package io.github.r0whammer.haenix.local;

import android.content.ClipData;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.view.DragEvent;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import java.util.LinkedHashMap;
import java.util.Map;

// Local positioning is visual only. Moving a node never edits its configuration.
final class SetupCanvas extends LinearLayout {
    private final Map<View,Integer> nodes = new LinkedHashMap<>();
    private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path curve = new Path();
    private final Rect position = new Rect();
    private final int grid, line, accent;
    private View target;

    SetupCanvas(Context context, int line, int accent, int grid) {
        super(context);
        this.grid = grid;
        this.line = line;
        this.accent = accent;
        setWillNotDraw(false);
        setGravity(Gravity.CENTER_VERTICAL);
        setOnDragListener((v,event) -> {
            if (!nodes.containsKey(event.getLocalState())) return false;
            if (event.getAction() == DragEvent.ACTION_DROP) {
                View item = (View)event.getLocalState();
                item.setTranslationY(0);
                bounds(item);
                float y = Math.max(getPaddingTop(), Math.min(getHeight() - getPaddingBottom() - item.getHeight(),
                    event.getY() - item.getHeight()/2f));
                item.setTranslationY(y - position.top);
                invalidate();
            }
            return true;
        });
    }

    void target(View view) { target = view; }
    void machine(View view, int color) { nodes.put(view, color); }
    void node(View view, int color) {
        nodes.put(view, color);
        view.setOnLongClickListener(v -> v.startDragAndDrop(ClipData.newPlainText("", ""),
            new View.DragShadowBuilder(v), v, 0));
    }

    void arrange() {
        for (View view : nodes.keySet()) view.setTranslationY(0);
        invalidate();
    }

    private void bounds(View view) {
        view.getDrawingRect(position);
        offsetDescendantRectToMyCoords(view, position);
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float unit = grid / 16f;
        ink.setStyle(Paint.Style.FILL);
        ink.setColor(line);
        for (int i = grid / 2; i < getWidth(); i += grid) {
            for (int j = grid / 2; j < getHeight(); j += grid) canvas.drawCircle(i,j,unit*.8f,ink);
        }
        bounds(target);
        boolean fleet = target == getChildAt(0);
        float end = fleet ? position.right : position.left, center = position.exactCenterY();
        for (Map.Entry<View,Integer> node : nodes.entrySet()) {
            View v = node.getKey();
            bounds(v);
            float x = fleet ? position.left : position.right, y = position.exactCenterY(), mid = (end+x)/2f;
            curve.rewind();
            curve.moveTo(x,y);
            curve.cubicTo(mid,y,mid,center,end,center);
            ink.setStyle(Paint.Style.STROKE);
            ink.setStrokeWidth(unit * (v.isSelected() ? 2.4f : 1.6f));
            ink.setColor(v.isSelected() ? node.getValue() : line);
            canvas.drawPath(curve,ink);
            ink.setStyle(Paint.Style.FILL);
            ink.setColor(node.getValue());
            canvas.drawCircle(x,y,4*unit,ink);
        }
        ink.setColor(accent);
        canvas.drawCircle(end,center,4*unit,ink);
    }
}
