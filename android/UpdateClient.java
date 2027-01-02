package io.github.r0whammer.haenix.local;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.Proxy;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.cert.CertificateFactory;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;

// Native transport only. The address and trust anchor come from the signed APK.
final class UpdateClient {
    private static final int LIMIT = 32 * 1024 * 1024;
    private volatile boolean cancelled;
    private volatile HttpsURLConnection connection;

    void cancel() {
        cancelled = true;
        HttpsURLConnection current = connection;
        // Disconnect can block, and interrupt alone need not wake a socket read.
        if (current != null) new Thread(current::disconnect, "Haenix disconnect").start();
    }

    private void checkCancelled() throws InterruptedIOException {
        if (cancelled || Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
    }

    // Only fixed, local text is safe to show in the update dialog.
    static final class InvalidResponse extends IOException {
        InvalidResponse(String message) { super(message); }
    }

    // Only connection failures before an HTTP response offer the browser.
    // Certificate, transfer and APK verification failures remain terminal.
    static final class Unreachable extends IOException {
        private final String address;
        private final String proof;
        final String stage;

        Unreachable(String address, String proof, IOException cause, boolean connected) {
            super(cause);
            this.address = address;
            this.proof = proof;
            this.stage = failedStage(cause, connected);
        }

        // Android's Socket.createImpl can replace the original IOException
        // with a bare SocketException. Never show raw exception text or traces.
        private static String failedStage(IOException cause, boolean connected) {
            if (connected) return "response";
            for (StackTraceElement frame : cause.getStackTrace()) {
                String type = frame.getClassName();
                if (type.equals("java.net.Socket") && frame.getMethodName().equals("createImpl")) return "socket";
                if (type.contains(".conscrypt.") || type.startsWith("javax.net.ssl.")) return "TLS";
            }
            return "connect";
        }

        String socketCode() {
            String message = getCause().getMessage();
            if (message != null) {
                for (String code : new String[] {"EPERM", "EACCES", "EMFILE", "ENFILE", "ENETUNREACH",
                        "EHOSTUNREACH", "ECONNREFUSED", "ECONNRESET", "EPIPE", "ETIMEDOUT"}) {
                    if (message.contains("failed: " + code + " (")) return code;
                }
                if ("Socket is closed".equalsIgnoreCase(message) || "Socket closed".equalsIgnoreCase(message))
                    return "closed";
            }
            return getCause().getClass().getSimpleName();
        }

        String browserUrl() throws Exception {
            String origin = "http://" + address + ":43872";
            String path = "/download/" + System.currentTimeMillis();
            byte[] key = MessageDigest.getInstance("SHA-256").digest(
                ("haenix-browser-v1:" + proof).getBytes(StandardCharsets.US_ASCII));
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return origin + path + "/" + hex(mac.doFinal((origin + path).getBytes(StandardCharsets.US_ASCII)))
                + "/Haenix.apk";
        }
    }

    boolean fetch(String address, InputStream certificate, File installed, File target) throws Exception {
        checkCancelled();
        KeyStore pins = KeyStore.getInstance(KeyStore.getDefaultType());
        pins.load(null, null);
        pins.setCertificateEntry("pc", CertificateFactory.getInstance("X.509").generateCertificate(certificate));
        TrustManagerFactory trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        trust.init(pins);
        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(null, trust.getTrustManagers(), null);

        URL url = new URL("https", address, 43871, "/update");
        String proof;
        try (InputStream input = new FileInputStream(installed)) {
            proof = digest("SHA-512", input, null, installed.length());
        }
        // A replacement delivery briefly releases the port while it starts.
        // Only retry connection refusal. Never retry a rejected certificate or build.
        try {
            return request(url, tls, proof, target);
        } catch (Unreachable e) {
            checkCancelled();
            if (!(e.getCause() instanceof ConnectException)) throw e;
            Thread.sleep(750);
            return request(url, tls, proof, target);
        }
    }

    private boolean request(URL url, SSLContext tls, String proof, File target) throws Exception {
        HttpsURLConnection request = (HttpsURLConnection) url.openConnection(Proxy.NO_PROXY);
        request.setSSLSocketFactory(tls.getSocketFactory());
        request.setInstanceFollowRedirects(false);
        request.setUseCaches(false);
        request.setConnectTimeout(5000);
        request.setReadTimeout(12000);
        connection = request;
        try {
            checkCancelled();
            request.setRequestProperty("X-Haenix-Base", proof);
            request.setRequestProperty("Accept-Encoding", "identity");
            int status;
            boolean connected = false;
            try {
                request.connect();
                connected = true;
                checkCancelled();
                status = request.getResponseCode();
            } catch (SocketException | SocketTimeoutException e) {
                throw new Unreachable(url.getHost(), proof, e, connected);
            }
            checkCancelled();
            if (status == 204) return false;
            if (status == 403) throw new InvalidResponse("The PC recognized this build but blocked this network. Join the PC’s Wi-Fi or run delivery in T3 with your VPN address or subnet, then try again.");
            if (status == 404) throw new InvalidResponse("The PC declined this build. Install the latest Wi-Fi build from the T3 browser link once.");
            long length = request.getContentLengthLong();
            if (status != 200 || length < 1 || length > LIMIT) {
                throw new InvalidResponse("The PC did not return a valid APK. Run delivery again in T3.");
            }
            try (InputStream input = request.getInputStream(); OutputStream output = new FileOutputStream(target)) {
                if (!digest("SHA-256", input, output, length).equals(request.getHeaderField("X-Haenix-SHA256"))) {
                    throw new InvalidResponse("The download checksum did not match. Try Wi-Fi update again.");
                }
            }
            return true;
        } finally {
            connection = null;
            request.disconnect();
        }
    }

    private String digest(String algorithm, InputStream input, OutputStream output, long remaining) throws Exception {
        MessageDigest hash = MessageDigest.getInstance(algorithm);
        byte[] buffer = new byte[32768];
        while (true) {
            checkCancelled();
            int count = input.read(buffer);
            if (count == -1) break;
            remaining -= count;
            if (remaining < 0) throw new IOException("Oversized update");
            hash.update(buffer, 0, count);
            if (output != null) output.write(buffer, 0, count);
        }
        if (remaining != 0) throw new IOException("Incomplete update");
        return hex(hash.digest());
    }

    private static String hex(byte[] bytes) {
        StringBuilder hex = new StringBuilder();
        for (byte b : bytes) hex.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
        return hex.toString();
    }
}
