package io.github.r0whammer.haenix.local;

import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Render only the widget vocabulary declared by Blood. Events stay opaque.
final class NativeScreen {
    private static final int INK = 0xff101714, PANEL = 0xff1c2923, LINE = 0xff34473e;
    private static final int TEXT = 0xfff1f6ee, MUTED = 0xffb4c7bc, MINT = 0xffaae9b7;
    private final MainActivity activity;
    private final LinearLayout toolbar, tabs, content;
    private JSONArray navigation;
    private final ScrollView scroll;
    private final ProgressBar progress;
    private final TextView title, note;
    private String page = "";

    NativeScreen(MainActivity owner, boolean wifi) {
        activity = owner;
        LinearLayout root = box(false);
        root.setBackgroundColor(INK);
        if (Build.VERSION.SDK_INT >= 30) {
            activity.getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets space = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(space.left, space.top, space.right, space.bottom);
                return insets;
            });
        }
        toolbar = box(true);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(16), 0, dp(8), 0);
        TextView brand = label("Haenix", 20, MINT, true);
        toolbar.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
        if (wifi) toolbar.addView(action("Wi-Fi update", activity::update));
        toolbar.addView(action("Files", activity::files));
        root.addView(toolbar);
        tabs = box(true);
        tabs.setPadding(dp(10), 0, dp(10), 0);
        tabs.setGravity(Gravity.CENTER);
        tabs.addOnLayoutChangeListener((v, l, t, r, b, oldL, oldT, oldR, oldB) -> {
            if (r - l != oldR - oldL) layoutTabs();
        });
        root.addView(tabs, -1, -2);
        progress = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        root.addView(progress, -1, dp(6));
        scroll = new ScrollView(activity);
        content = box(false);
        scroll.addView(content);
        scroll.addOnLayoutChangeListener((v, l, t, r, b, oldL, oldT, oldR, oldB) -> {
            int margin = Math.max(dp(16), (r - l - dp(760)) / 2);
            content.setPadding(margin, dp(12), margin, dp(32));
        });
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        title = label("Opening library…", 26, TEXT, true);
        note = label("", 14, MINT, false);
        content.addView(title);
        activity.setContentView(root);
    }

    private int dp(int value) { return Math.round(value * activity.getResources().getDisplayMetrics().density); }

    private LinearLayout box(boolean horizontal) {
        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(horizontal ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        return layout;
    }

    private TextView label(String text, int size, int color, boolean bold) {
        TextView view = new TextView(activity);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return view;
    }

    private void surface(View view, int color, int edge) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(14));
        shape.setStroke(dp(1), edge);
        view.setBackground(new RippleDrawable(ColorStateList.valueOf(0x4464c485), shape, null));
    }

    private Button action(String text, Runnable run) {
        Button button = new Button(activity);
        button.setAllCaps(false);
        button.setText(text);
        button.setTextColor(MINT);
        button.setTextSize(15);
        button.setMinimumHeight(dp(48));
        button.setMinWidth(dp(48));
        button.setStateListAnimator(null);
        button.setElevation(0);
        button.setPadding(dp(12), 0, dp(12), 0);
        surface(button, INK, INK);
        button.setOnClickListener(v -> run.run());
        return button;
    }

    void busy(boolean active) { progress.setVisibility(active ? View.VISIBLE : View.INVISIBLE); }

    void failure(String message) {
        if (page.isEmpty()) title.setText("Library unavailable");
        new AlertDialog.Builder(activity).setTitle("Haenix").setMessage(message)
            .setPositiveButton("OK", null).show();
    }

    private void layoutTabs() {
        if (navigation == null || tabs.getWidth() == 0) return;
        tabs.removeAllViews();
        int remaining = tabs.getWidth() - tabs.getPaddingLeft() - tabs.getPaddingRight();
        Button more = action("More ▾", () -> {
            String[] names = new String[navigation.length()];
            for (int i = 0; i < names.length; i++) names[i] = navigation.optJSONObject(i).optString("title");
            new AlertDialog.Builder(activity).setTitle("Sections").setItems(names,
                (dialog, index) -> choose(navigation.optJSONObject(index))).show();
        });
        more.measure(0, 0);
        for (int i = 0; i < navigation.length(); ++i) {
            JSONObject row = navigation.optJSONObject(i);
            String name = row.optString("title");
            Button tab = action(name, () -> choose(row));
            tab.measure(0, 0);
            int reserve = i + 1 < navigation.length() ? more.getMeasuredWidth() : 0;
            if (tab.getMeasuredWidth() + reserve > remaining) {
                tabs.addView(more);
                break;
            }
            if (name.equals(page)) {
                surface(tab, PANEL, LINE);
                tab.setSelected(true);
            }
            remaining -= tab.getMeasuredWidth();
            tabs.addView(tab);
        }
    }

    void show(JSONObject frame) {
        String next = frame.optString("page");
        boolean changed = !next.equals(page) || !frame.optString("title").equals(title.getText().toString());
        page = next;
        int y = changed ? 0 : scroll.getScrollY();
        content.removeAllViews();
        navigation = frame.optJSONArray("nav");
        layoutTabs();
        title.setText(frame.optString("title"));
        note.setText(page + "   ·   " + frame.optString("note"));
        content.addView(note);
        content.addView(title);
        if (frame.optBoolean("canImport")) content.addView(action("Import saved library", activity::pick));
        JSONArray rows = frame.optJSONArray("rows");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (!"shortcut".equals(row.optString("kind"))) { addRow(row); continue; }
            LinearLayout group = box(true);
            do {
                JSONObject item = rows.optJSONObject(i);
                Button button = action(item.optString("title"), () -> choose(item));
                surface(button, PANEL, LINE);
                LinearLayout.LayoutParams cell = new LinearLayout.LayoutParams(0, -2, 1);
                cell.setMargins(dp(2), dp(8), dp(2), 0);
                group.addView(button, cell);
                ++i;
            } while (i < rows.length() && "shortcut".equals(rows.optJSONObject(i).optString("kind")));
            --i;
            content.addView(group);
        }
        scroll.post(() -> scroll.scrollTo(0, y));
    }

    private void addRow(JSONObject row) {
        String kind = row.optString("kind"), detail = row.optString("note");
        boolean primary = kind.equals("primary"), heading = kind.equals("header"), code = kind.equals("code");
        LinearLayout card = box(false);
        card.setPadding(dp(heading ? 2 : 14), dp(12), dp(heading ? 2 : 14), dp(12));
        TextView text = label(row.optString("title"), code ? 13 : heading ? 20 : 16,
            primary ? INK : TEXT, !code);
        if (code) { text.setTypeface(Typeface.MONOSPACE); text.setTextIsSelectable(true); }
        if (heading && Build.VERSION.SDK_INT >= 28) text.setAccessibilityHeading(true);
        card.addView(text);
        if (!detail.isEmpty()) {
            TextView description = label(detail, 14, primary ? INK : MUTED, false);
            description.setPadding(0, dp(4), 0, 0);
            card.addView(description);
        }
        if (!heading) surface(card, primary ? MINT : PANEL, primary ? MINT : LINE);
        if (!row.optString("event").isEmpty()) {
            card.setMinimumHeight(dp(52));
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setFocusable(true);
            card.setOnClickListener(v -> choose(row));
            card.setAccessibilityDelegate(new View.AccessibilityDelegate() {
                @Override public void onInitializeAccessibilityNodeInfo(View host, android.view.accessibility.AccessibilityNodeInfo info) {
                    super.onInitializeAccessibilityNodeInfo(host, info);
                    info.setClassName(Button.class.getName());
                }
            });
        }
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(8);
        content.addView(card, params);
    }

    private void choose(JSONObject row) {
        if (activity.busy) return;
        String confirm = row.optString("confirm");
        JSONArray inputs = row.optJSONArray("inputs");
        if (inputs.length() == 0 && confirm.isEmpty()) {
            activity.submit(row.optString("event"), new JSONArray());
            return;
        }
        LinearLayout form = box(false);
        form.setPadding(dp(24), dp(8), dp(24), dp(8));
        if (!confirm.isEmpty()) form.addView(label(confirm, 16, TEXT, false));
        View[] fields = new View[inputs.length()];
        for (int i = 0; i < inputs.length(); i++) {
            JSONObject spec = inputs.optJSONObject(i);
            JSONArray items = spec.optJSONArray("choices");
            String value = spec.optString("value");
            TextView caption = label(spec.optString("label"), 14, MINT, true);
            caption.setPadding(0, dp(14), 0, dp(4));
            form.addView(caption);
            if (items.length() > 0) {
                String[] values = new String[items.length()];
                int selected = 0;
                for (int j = 0; j < values.length; j++) {
                    values[j] = items.optString(j);
                    if (value.equals(values[j])) selected = j;
                }
                Spinner spinner = new Spinner(activity, Spinner.MODE_DIALOG);
                spinner.setPrompt(spec.optString("label"));
                ArrayAdapter<String> adapter = new ArrayAdapter<>(activity, android.R.layout.simple_spinner_item, values);
                adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
                spinner.setAdapter(adapter);
                spinner.setSelection(selected);
                fields[i] = spinner;
            } else {
                EditText edit = new EditText(activity);
                boolean multi = spec.optBoolean("multiline");
                edit.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                    | (multi ? InputType.TYPE_TEXT_FLAG_MULTI_LINE : 0));
                edit.setMinLines(multi ? 3 : 1);
                edit.setText(value);
                fields[i] = edit;
            }
            fields[i].setMinimumHeight(dp(48));
            fields[i].setId(View.generateViewId());
            caption.setLabelFor(fields[i].getId());
            form.addView(fields[i], -1, -2);
        }
        ScrollView pane = new ScrollView(activity);
        pane.addView(form);
        new AlertDialog.Builder(activity).setTitle(row.optString("title")).setView(pane)
            .setNegativeButton("Cancel", null).setPositiveButton(confirm.isEmpty() ? "Apply" : "Continue", (dialog, id) -> {
                JSONArray values = new JSONArray();
                try {
                    for (int i = 0; i < fields.length; i++) {
                        String value = fields[i] instanceof Spinner ? ((Spinner) fields[i]).getSelectedItem().toString()
                            : ((EditText) fields[i]).getText().toString();
                        values.put(new JSONObject().put("key", inputs.getJSONObject(i).getString("key")).put("value", value));
                    }
                    activity.submit(row.optString("event"), values);
                } catch (JSONException error) { failure("Could not read the form."); }
            }).show();
    }
}
