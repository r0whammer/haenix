package io.github.r0whammer.haenix.local;

import android.graphics.*;
import android.graphics.drawable.Drawable;

// The same 24-unit line drawings as web/composer.js, drawn at device density.
final class ComposerIcon extends Drawable {
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final String name;
    private final int size;

    ComposerIcon(String name, int color, int pixels) {
        this.name = name;
        size = pixels;
        pen.setStyle(Paint.Style.STROKE);
        pen.setColor(color);
        pen.setStrokeWidth(1.7f);
        pen.setStrokeCap(Paint.Cap.ROUND);
        pen.setStrokeJoin(Paint.Join.ROUND);
    }

    private void line(float... points) {
        path.moveTo(points[0], points[1]);
        for (int i = 2; i < points.length; i += 2) path.lineTo(points[i], points[i + 1]);
    }

    private void box(int l, int t, int r, int b) {
        path.addRoundRect(l, t, r, b, 2, 2, Path.Direction.CW);
    }

    private void dot(int x, int y, int r) { path.addCircle(x, y, r, Path.Direction.CW); }

    @Override public void draw(Canvas canvas) {
        canvas.save();
        canvas.translate(getBounds().left, getBounds().top);
        canvas.scale(getBounds().width() / 24f, getBounds().height() / 24f);
        path.rewind();
        switch (name) {
            case "menu": line(3,5,21,5); line(3,12,21,12); line(3,19,21,19); break;
            case "folder": line(3,6,9,6,11,8,21,8,21,19,3,19,3,6); line(3,10,21,10); break;
            case "editor": box(3,4,21,20); line(9,4,9,20); break;
            case "matrix": box(3,3,21,21); line(3,10,21,10); line(10,3,10,21); break;
            case "graph":
                dot(5,5,3); dot(5,19,3); dot(19,12,3); line(8,5,11,5,11,19,8,19); line(11,12,16,12); break;
            case "undo": case "redo":
                if (name.equals("redo")) canvas.scale(-1, 1, 12, 12);
                line(4,4,4,10,10,10);
                path.addArc(3.5f,5,19.5f,21,202,309); break;
            case "arrow": line(4,12,20,12); line(14,6,20,12,14,18); break;
            case "down": line(6,9,12,15,18,9); break;
            case "add": line(5,12,19,12); line(12,5,12,19); break;
            case "edit": line(4,16,16,4,20,8,8,20,4,20,4,16); line(14,6,18,10); break;
            case "close": line(6,6,18,18); line(18,6,6,18); break;
            case "check": line(5,12,9,16,19,6); break;
            case "warning": line(12,3,2,21,22,21,12,3); line(12,9,12,14); line(12,17,12,17.1f); break;
            case "remove": dot(12,12,9); line(7,12,17,12); break;
            case "preview": line(7,4,7,20,19,12,7,4); break;
            case "layers":
                line(12,3,22,8,12,13,2,8,12,3); line(2,12,12,17,22,12); line(2,16,12,21,22,16); break;
            case "server": box(3,3,21,11); box(3,13,21,21); line(7,7,8,7); line(7,17,8,17); break;
            case "arrange": box(3,3,10,10); box(3,14,10,21); box(14,8,21,15); break;
            case "essentials":
                line(3,6,11,6); line(15,6,21,6); line(3,12,6,12); line(10,12,21,12);
                line(3,18,14,18); line(18,18,21,18); dot(13,6,2); dot(8,12,2); dot(16,18,2); break;
            case "jellyfin":
                line(8,4,20,12,8,20,8,4); pen.setStyle(Paint.Style.FILL_AND_STROKE);
                canvas.drawPath(path,pen); pen.setStyle(Paint.Style.STROKE); path.rewind(); line(4,6,4,18); break;
            case "caddy":
                dot(12,12,9); path.addOval(8,3,16,21,Path.Direction.CW); line(3,12,21,12); break;
            case "ssh": box(3,4,21,20); line(7,9,10,12,7,15); line(13,15,17,15); break;
            case "containers":
                line(12,2,21,7,21,17,12,22,3,17,3,7,12,2);
                line(3,7,12,12,21,7); line(12,12,12,22); line(8,5,17,10); break;
            case "maintenance": dot(12,12,9); line(12,7,12,12,16,14); break;
            case "sync":
                line(20,9); path.cubicTo(17,2,10,2,6,6); path.lineTo(3,9);
                line(3,3,3,9,9,9); line(4,15); path.cubicTo(7,22,14,22,18,18);
                path.lineTo(21,15); line(21,21,21,15,15,15); break;
        }
        canvas.drawPath(path, pen);
        canvas.restore();
    }

    @Override public int getIntrinsicHeight() { return size; }
    @Override public int getIntrinsicWidth() { return size; }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    @Override public void setAlpha(int alpha) { pen.setAlpha(alpha); invalidateSelf(); }
    @Override public void setColorFilter(ColorFilter filter) { pen.setColorFilter(filter); invalidateSelf(); }
}
