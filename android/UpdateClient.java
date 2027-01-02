package io.github.r0whammer.haenix.local;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Proxy;
import java.net.URL;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.cert.CertificateFactory;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;

// Native transport only. The address and trust anchor come from the signed APK.
final class UpdateClient {
    private static final int LIMIT = 32 * 1024 * 1024;

    static boolean fetch(String address, InputStream certificate, File installed, File target) throws Exception {
        KeyStore pins = KeyStore.getInstance(KeyStore.getDefaultType());
        pins.load(null, null);
        pins.setCertificateEntry("pc", CertificateFactory.getInstance("X.509").generateCertificate(certificate));
        TrustManagerFactory trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        trust.init(pins);
        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(null, trust.getTrustManagers(), null);

        URL url = new URL("https", address, 43871, "/update");
        HttpsURLConnection request = (HttpsURLConnection) url.openConnection(Proxy.NO_PROXY);
        request.setSSLSocketFactory(tls.getSocketFactory());
        request.setInstanceFollowRedirects(false);
        request.setUseCaches(false);
        request.setConnectTimeout(5000);
        request.setReadTimeout(12000);
        try {
            try (InputStream input = new FileInputStream(installed)) {
                request.setRequestProperty("X-Haenix-Base", digest("SHA-512", input, null, installed.length()));
            }
            int status = request.getResponseCode();
            if (status == 204) return false;
            long length = request.getContentLengthLong();
            if (status != 200 || length < 1 || length > LIMIT) throw new IOException("Invalid response");
            try (InputStream input = request.getInputStream(); OutputStream output = new FileOutputStream(target)) {
                if (!digest("SHA-256", input, output, length).equals(request.getHeaderField("X-Haenix-SHA256"))) {
                    throw new IOException("Incomplete download");
                }
            }
            return true;
        } finally {
            request.disconnect();
        }
    }

    private static String digest(String algorithm, InputStream input, OutputStream output, long remaining) throws Exception {
        MessageDigest hash = MessageDigest.getInstance(algorithm);
        byte[] buffer = new byte[32768];
        for (int count; (count = input.read(buffer)) != -1;) {
            remaining -= count;
            if (remaining < 0) throw new IOException("Oversized update");
            hash.update(buffer, 0, count);
            if (output != null) output.write(buffer, 0, count);
        }
        if (remaining != 0) throw new IOException("Incomplete update");
        StringBuilder hex = new StringBuilder();
        for (byte b : hash.digest()) hex.append(String.format("%02x", b & 255));
        return hex.toString();
    }
}
