package io.github.r0whammer.haenix.local;

import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Android widget adapter for the Blood workbench. Layout follows the desktop
// composer and its phone breakpoints. Only Blood reads or creates edit events.
final class NativeScreen {
    private final MainActivity activity;
    private final FrameLayout stage;
    private final LinearLayout root, content;
    private FrameLayout drawer;
    private View menu;
    private final ScrollView scroll;
    private final ProgressBar progress;
    private final TextView loading;
    private final boolean dark;
    private final int canvas, paper, text, dim, line, primary, mint, tint, blue, soft, danger;
    private static final int BAR = 0xff10160d, BRAND = 0xffdeedcb;
    private JSONObject frame;
    private int width, documentWidth;
    private boolean wide, large;
    private LinearLayout cards;
    private EditText search;

    NativeScreen(MainActivity owner, boolean wifi) {
        activity = owner;
        dark = (owner.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        canvas = dark ? 0xff080808 : 0xfffcfcfc;
        paper = dark ? 0xff111111 : Color.WHITE;
        text = dark ? 0xfff5f5f5 : 0xff27272a;
        dim = dark ? 0xffb3b3b3 : 0xff595960;
        line = dark ? 0xff333333 : 0xffd9d9dc;
        primary = dark ? 0xff346bf1 : 0xff1b4ed8;
        blue = dark ? 0xff6490f2 : 0xff1e44ad;
        mint = dark ? 0xff42c69b : 0xff0d704f;
        tint = dark ? 0xff12251f : 0xffe1f0eb;
        soft = dark ? 0xff1d1d1d : 0xfff4f4f5;
        danger = dark ? 0xfffb7c7c : 0xffbd3535;
        stage = new FrameLayout(activity);
        stage.setBackgroundColor(BAR);
        root = box(false);
        stage.addView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            activity.getWindow().setDecorFitsSystemWindows(false);
            stage.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets space = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(space.left, space.top, space.right, space.bottom);
                return insets;
            });
        }
        LinearLayout toolbar = box(true);
        pad(toolbar, 16, 0, 4, 0);
        toolbar.addView(label("Haenix", 16, BRAND, false), flex());
        if (wifi) toolbar.addView(button("Wi-Fi update", "", BRAND, activity::update));
        toolbar.addView(button("Export saved", "", BRAND, activity::export));
        root.addView(toolbar);
        FrameLayout body = new FrameLayout(activity);
        scroll = new ScrollView(activity);
        scroll.setBackgroundColor(canvas);
        content = box(false);
        scroll.addView(content);
        scroll.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob) -> {
            if (r - l != or - ol && frame != null) scroll.post(() -> draw(false));
        });
        body.addView(scroll);
        progress = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        progress.setIndeterminateTintList(ColorStateList.valueOf(primary));
        body.addView(progress, -1, dp(4));
        root.addView(body, new LinearLayout.LayoutParams(-1, 0, 1));
        loading = label("Opening library…", 16, text, false);
        pad(loading, 16, 16, 16, 16);
        content.addView(loading);
        activity.setContentView(stage);
    }

    int dp(int n) { return Math.round(n * activity.getResources().getDisplayMetrics().density); }
    private LinearLayout.LayoutParams flex() { return new LinearLayout.LayoutParams(0, -2, 1); }

    private LinearLayout box(boolean horizontal) {
        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(horizontal ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        if (horizontal) layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    private void pad(View v, int left, int top, int right, int bottom) {
        v.setPadding(dp(left), dp(top), dp(right), dp(bottom));
    }

    private void gap(LinearLayout parent, int size) {
        boolean row = parent.getOrientation() == LinearLayout.HORIZONTAL;
        parent.addView(new Space(activity), row ? dp(size) : 1, row ? 1 : dp(size));
    }

    private void rule(LinearLayout parent) {
        View border = new View(activity);
        border.setBackgroundColor(line);
        boolean row = parent.getOrientation() == LinearLayout.HORIZONTAL;
        parent.addView(border, row ? dp(1) : -1, row ? -1 : dp(1));
    }

    private TextView label(String value, float size, int color, boolean bold) {
        TextView v = new TextView(activity);
        v.setText(value);
        v.setTextSize(size);
        v.setTextColor(color);
        v.setIncludeFontPadding(false);
        v.setLineSpacing(0, 1.14f);
        if (bold) v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return v;
    }

    private TextView single(String value, float size, int color) {
        TextView v = label(value, size, color, true);
        v.setSingleLine();
        v.setEllipsize(TextUtils.TruncateAt.END);
        return v;
    }

    private TextView kicker(String value) {
        TextView v = label(value.toUpperCase(java.util.Locale.ROOT), 11, dim, true);
        v.setLetterSpacing(.07f);
        return v;
    }

    private void surface(View v, int color, int edge, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        if (edge != 0) shape.setStroke(dp(1), edge);
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(dark ? 0x30ffffff : 0x18000000), shape, null));
    }

    private ImageView icon(String name, int color, int size) {
        ImageView v = new ImageView(activity);
        v.setImageDrawable(new ComposerIcon(name, color, dp(size)));
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    private int tone(String name) {
        switch (name) {
            case "essentials": case "ssh": return dark ? 0xffcb9bfb : 0xff712fa0;
            case "caddy": case "sync": case "layers": return mint;
            case "maintenance": return dark ? 0xfffdb241 : 0xff945300;
            default: return blue;
        }
    }

    private ImageView tile(String name, int size) {
        int color = tone(name);
        ImageView v = icon(name, color, size < 30 ? 16 : 19);
        v.setScaleType(ImageView.ScaleType.CENTER);
        surface(v, (color & 0xffffff) | 0x20000000, 0, 6);
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(size), dp(size)));
        return v;
    }

    private void click(View v, String description, Runnable action) {
        v.setFocusable(true);
        if (!description.isEmpty()) v.setContentDescription(description);
        v.setOnClickListener(ignore -> { if (!activity.busy) action.run(); });
        v.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override public void onInitializeAccessibilityNodeInfo(View host, android.view.accessibility.AccessibilityNodeInfo info) {
                super.onInitializeAccessibilityNodeInfo(host, info);
                info.setClassName(Button.class.getName());
            }
        });
    }

    private TextView button(String name, String symbol, int color, Runnable action) {
        TextView v = label(name, 13, color, true);
        v.setGravity(Gravity.CENTER);
        v.setMinimumHeight(dp(48));
        v.setMinimumWidth(dp(48));
        pad(v, 10, 2, 10, 2);
        if (!symbol.isEmpty()) {
            v.setCompoundDrawablesWithIntrinsicBounds(new ComposerIcon(symbol,color,dp(16)), null,null,null);
            v.setCompoundDrawablePadding(dp(6));
        }
        surface(v, 0, 0, 7);
        click(v, name, action);
        return v;
    }

    private JSONObject tool(String kind) {
        JSONArray tools = frame.optJSONArray("tools");
        for (int i = 0; i < tools.length(); ++i) {
            JSONObject row = tools.optJSONObject(i);
            if (kind.equals(row.optString("kind"))) return row;
        }
        return null;
    }

    private TextView action(JSONObject row, int color) {
        return button(row.optString("title"), row.optString("icon"), color, () -> choose(row));
    }

    private TextView square(JSONObject row, String symbol) {
        TextView v = button("", symbol, dim, () -> choose(row));
        v.setContentDescription(row.optString("title"));
        if (row.optString("event").isEmpty()) { v.setEnabled(false); v.setAlpha(.35f); }
        return v;
    }

    void busy(boolean active) { progress.setVisibility(active ? View.VISIBLE : View.INVISIBLE); }

    AlertDialog failure(String message) {
        if (frame == null) loading.setText("Library unavailable");
        return new AlertDialog.Builder(activity).setTitle("Haenix").setMessage(message).setPositiveButton("OK", null).show();
    }

    void show(JSONObject next) {
        boolean reset = frame == null || !next.optString("page").equals(frame.optString("page"))
            || !next.optString("title").equals(frame.optString("title"));
        frame = next;
        if (next.optBoolean("refresh") && cards != null && search != null) {
            drawCards();
            if (!search.getText().toString().equals(frame.optString("filter"))) search.post(filterTask);
            return;
        }
        if (scroll.getWidth() > 0) draw(reset);
    }

    private void draw(boolean reset) {
        if (frame == null || scroll.getWidth() == 0) return;
        closeSidebar();
        menu = null;
        int y = reset ? 0 : scroll.getScrollY();
        if (search != null) search.removeCallbacks(filterTask);
        search = null;
        cards = null;
        int full = Math.round(scroll.getWidth() / activity.getResources().getDisplayMetrics().density);
        width = Math.min(full, 1440);
        wide = width > 690;
        large = width >= 1000;
        int inset = wide ? Math.min(24, Math.round(width * .016f)) : 8;
        int margin = (full - width) / 2 + inset;
        documentWidth = width - 2 * inset - 2 - (wide ? shelfWidth() + 1 : 0);
        content.removeAllViews();
        pad(content, margin, wide ? 12 : 8, margin, 20);
        if (frame.optJSONArray("nav").length() > 0) mast();
        LinearLayout panel = box(wide && frame.optBoolean("document"));
        panel.setGravity(Gravity.TOP | Gravity.START);
        surface(panel, paper, line, 10);
        pad(panel, 1, 1, 1, 1);
        content.addView(panel);
        LinearLayout document = box(false);
        if (frame.optBoolean("document")) {
            shelf(panel);
            rule(panel);
            header(document);
            rule(document);
        }
        if (panel.getOrientation() == LinearLayout.HORIZONTAL) panel.addView(document, flex());
        else panel.addView(document, -1, -2);
        if (frame.optString("page").equals("Editor")) compose(document);
        else {
            LinearLayout list = box(false);
            pad(list, 13, 6, 13, 14);
            renderRows(list, frame.optJSONArray("rows"));
            document.addView(list);
        }
        LinearLayout footer = box(true);
        footer.addView(label(frame.optString("note"), 12, dim, false), flex());
        if (frame.optBoolean("canImport")) footer.addView(button("Import saved library", "", blue, activity::pick));
        else footer.addView(button("Files", "", dim, activity::files));
        content.addView(footer);
        scroll.post(() -> scroll.scrollTo(0, y));
    }

    private void mast() {
        LinearLayout top = box(true);
        boolean inline = wide && width >= 645 * Math.max(1f, activity.getResources().getConfiguration().fontScale);
        if (!wide && frame.optBoolean("document")) {
            menu = menuButton("menu", "Open sidebar", this::openSidebar);
            top.addView(menu);
        }
        TextView identity = button("This device", menu == null ? "folder" : "", text, activity::files);
        pad(identity,0,0,0,0);
        identity.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        LinearLayout tabs = segments(frame.optJSONArray("nav"));
        if (inline) {
            top.addView(identity);
            top.addView(new Space(activity), flex());
            top.addView(tabs, dp(330), -2);
            top.addView(new Space(activity), flex());
        } else top.addView(identity, flex());
        top.addView(square(tool("undo"), "undo"));
        top.addView(square(tool("redo"), "redo"));
        JSONObject review = tool("review");
        TextView primaryAction = button(review.optString("title"), "", Color.WHITE, () -> choose(review));
        primaryAction.setCompoundDrawablesWithIntrinsicBounds(null, null,
            new ComposerIcon(review.optString("icon"),Color.WHITE,dp(16)),null);
        primaryAction.setCompoundDrawablePadding(dp(6));
        surface(primaryAction, primary, 0, 7);
        top.addView(primaryAction);
        content.addView(top);
        if (!inline) { gap(content, 4); content.addView(tabs); }
        gap(content, wide ? 12 : 8);
    }

    private LinearLayout segments(JSONArray items) {
        LinearLayout tabs = box(true);
        surface(tabs, paper, line, 9);
        pad(tabs, 4, 4, 4, 4);
        for (int i = 0; i < items.length(); ++i) {
            JSONObject row = items.optJSONObject(i);
            boolean on = row.optBoolean("selected");
            int color = on ? text : dim;
            LinearLayout tab = box(true);
            tab.setGravity(Gravity.CENTER);
            tab.setMinimumHeight(dp(48));
            if (width > 360 && !row.optString("icon").isEmpty()) {
                tab.addView(icon(row.optString("icon"), color, 16));
                gap(tab, 5);
            }
            tab.addView(label(row.optString("title"), 11.5f, color, true));
            click(tab, row.optString("title"), () -> choose(row));
            surface(tab, on ? paper : 0, on ? line : 0, 7);
            tab.setSelected(on);
            tabs.addView(tab, flex());
        }
        return tabs;
    }
    private TextView picker(String name, JSONArray items) {
        String[] choices = new String[items.length()];
        int selected = 0;
        for (int i = 0; i < choices.length; i++) {
            choices[i] = items.optJSONObject(i).optString("title");
            if (items.optJSONObject(i).optBoolean("selected")) selected = i;
        }
        int initial = selected;
        TextView v = single(choices[selected], wide ? 13 : 14, text);
        v.setTypeface(Typeface.DEFAULT);
        v.setGravity(Gravity.CENTER_VERTICAL);
        v.setMinimumHeight(dp(48));
        v.setCompoundDrawablesWithIntrinsicBounds(null,null,new ComposerIcon("down",dim,dp(15)),null);
        pad(v, 9, 0, 4, 0);
        surface(v, paper, line, 6);
        click(v, name + ", " + choices[selected], () -> new AlertDialog.Builder(activity).setTitle(name)
            .setSingleChoiceItems(choices, initial, (d,i) -> { d.dismiss(); choose(items.optJSONObject(i)); })
            .setNegativeButton("Cancel", null).show());
        return v;
    }

    private int shelfWidth() { return Math.min(202, Math.max(150, Math.round(.22f * width))); }

    private void shelfItem(LinearLayout shelf, JSONObject row, String glyph, int color, boolean count) {
        boolean selected = row.optBoolean("selected");
        int ink = selected ? mint : color;
        LinearLayout item = box(true);
        item.setMinimumHeight(dp(48));
        pad(item, 0, 6, large || !wide ? 8 : 5, 6);
        surface(item, selected ? tint : 0, 0, 6);
        View rail = new View(activity);
        if (selected) rail.setBackgroundColor(mint);
        item.addView(rail, dp(3), dp(32));
        gap(item, wide ? 5 : 10);
        item.addView(icon(glyph, ink, wide ? 15 : 18));
        gap(item, wide ? 6 : 12);
        String name = row.optString("title");
        item.addView(label(name, !wide ? 15 : large ? 12.5f : 12, ink, selected || !count), flex());
        if (count) {
            gap(item, 4);
            item.addView(label(row.optString("note"), 11, selected ? mint : dim, false));
        }
        String note = row.optString("note");
        String suffix = !count ? "" : note.equals("1") ? " machine" : " machines";
        click(item, name + (note.isEmpty() ? "" : ", " + note + suffix), () -> {
            closeSidebar();
            choose(row);
        });
        item.setSelected(selected);
        shelf.addView(item);
    }

    private void shelfHeading(LinearLayout shelf, String title) {
        TextView heading = kicker(title);
        pad(heading, 7, 2, 0, 7);
        heading.setAccessibilityHeading(true);
        shelf.addView(heading);
    }

    private View menuButton(String symbol, String description, Runnable action) {
        ImageView item = icon(symbol, text, 21);
        item.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        item.setScaleType(ImageView.ScaleType.CENTER);
        item.setMinimumWidth(dp(48));
        item.setMinimumHeight(dp(48));
        surface(item, 0, 0, 7);
        click(item, description, action);
        return item;
    }

    private void openSidebar() {
        if (drawer != null || wide || !frame.optBoolean("document")) return;
        hideKeyboard();
        drawer = new FrameLayout(activity);
        drawer.setBackgroundColor(0x99000000);
        drawer.setOnClickListener(v -> closeSidebar());
        drawer.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        LinearLayout sheet = box(false);
        sheet.setBackgroundColor(paper);
        sheet.setClickable(true); // Keep taps in the empty part of the sheet off the backdrop.
        sheet.setAccessibilityPaneTitle("Configurations and machines");
        sheet.setElevation(dp(12));
        LinearLayout bar = box(true);
        pad(bar, 18, 4, 6, 4);
        bar.addView(icon("folder", dim, 18));
        gap(bar, 10);
        bar.addView(label("This device", 16, text, true), flex());
        View close = menuButton("close", "Close sidebar", this::closeSidebar);
        bar.addView(close);
        sheet.addView(bar);
        rule(sheet);
        ScrollView list = new ScrollView(activity);
        list.addView(sidebar());
        sheet.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        drawer.addView(sheet, new FrameLayout.LayoutParams(dp(Math.min(320, width - 56)), -1, Gravity.START));
        root.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        root.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        stage.addView(drawer);
        close.requestFocus();
    }

    boolean closeSidebar() {
        if (drawer == null) return false;
        stage.removeView(drawer);
        drawer = null;
        root.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
        root.setDescendantFocusability(ViewGroup.FOCUS_BEFORE_DESCENDANTS);
        if (menu != null) menu.requestFocus();
        return true;
    }

    // Phone drawer and persistent tablet sidebar share the same Blood events.
    private LinearLayout sidebar() {
        LinearLayout shelf = box(false);
        JSONArray configs = frame.optJSONArray("configs");
        JSONObject market = tool("market");
        int inset = !wide ? 12 : large ? 11 : 6;
        pad(shelf, inset, large ? 20 : 18, inset, 16);
        shelfHeading(shelf, "Configurations");
        for (int i = 0; i < configs.length(); i++) {
            shelfItem(shelf, configs.optJSONObject(i), "layers", text, true);
        }
        shelfItem(shelf, tool("new"), "add", mint, false);
        if (market != null) shelfItem(shelf, market, "containers", blue, false);
        else shelfItem(shelf, tool("base"), "editor", blue, false);
        gap(shelf, 14);
        rule(shelf);
        gap(shelf, 15);
        shelfHeading(shelf, "Machines");
        JSONArray machines = frame.optJSONArray("machines");
        if (machines.length() == 0) {
            TextView none = label("None registered", wide ? 12 : 14, dim, false);
            pad(none, 7, 2, 0, 3);
            shelf.addView(none);
        }
        for (int i = 0; i < machines.length(); i++) {
            shelfItem(shelf, machines.optJSONObject(i), "server", text, false);
        }
        shelfItem(shelf, tool("register"), "add", mint, false);
        return shelf;
    }

    private void shelf(LinearLayout panel) {
        if (wide) {
            panel.addView(sidebar(), dp(shelfWidth()), -2);
            return;
        }
        LinearLayout shelf = box(true);
        JSONArray configs = frame.optJSONArray("configs");
        JSONObject market = tool("market");
        panel.addView(shelf, -1, -2);
        pad(shelf, 6, 6, 6, 6);
        shelf.addView(picker("Configuration", configs), flex());
        shelf.addView(square(tool("new"), "add"));
        gap(shelf,4);
        TextView last = market == null ? action(tool("base"), blue)
            : button(market.optString("title"), "containers", blue, () -> choose(market));
        surface(last, paper, line, 7);
        shelf.addView(last);
    }

    private void header(LinearLayout document) {
        LinearLayout head = box(true);
        int inset = large ? 22 : wide ? 18 : 13;
        pad(head, inset, large ? 19 : wide ? 15 : 11, inset, 0);
        LinearLayout names = box(false);
        LinearLayout path = box(true);
        path.addView(label("Configuration", 11.5f, dim, false));
        if (frame.optBoolean("dirty")) {
            gap(path, 6);
            TextView draft = label("Draft", 11, mint, true);
            pad(draft,5,1,5,1);
            surface(draft,tint,0,4);
            path.addView(draft);
        }
        names.addView(path);
        JSONObject rename = tool("rename");
        TextView name = label(frame.optString("title"), width <= 360 ? 18 : 21, text, true);
        name.setLetterSpacing(-.018f);
        name.setTypeface(Typeface.create(Typeface.DEFAULT, 650, false));
        name.setMinimumHeight(dp(48));
        name.setGravity(Gravity.CENTER_VERTICAL);
        if (rename != null) {
            name.setCompoundDrawablesWithIntrinsicBounds(null, null, new ComposerIcon("edit", dim, dp(15)), null);
            name.setCompoundDrawablePadding(dp(6));
            click(name, rename.optString("title"), () -> choose(rename));
        }
        names.addView(name, -2, -2);
        names.addView(label(frame.optString("assignment"), 11.5f, dim, false));
        head.addView(names, flex());
        gap(head, 8);
        JSONArray scopes = frame.optJSONArray("scopes");
        boolean inlineScope = scopes.length() > 0 && wide
            && documentWidth >= 590 * Math.max(1f, activity.getResources().getConfiguration().fontScale);
        if (inlineScope) {
            LinearLayout scope = box(false);
            scope.addView(kicker("Edit scope"));
            gap(scope, 4);
            scope.addView(picker("Edit scope", scopes));
            head.addView(scope, dp(Math.min(235, Math.max(215, documentWidth / 3))), -2);
            gap(head, 10);
        }
        TextView preview = action(tool("preview"), text);
        surface(preview, paper, line, 7);
        head.addView(preview);
        document.addView(head);
        if (!inlineScope && scopes.length() > 1) {
            LinearLayout scope = box(true);
            pad(scope, inset, 8, inset, 0);
            scope.addView(kicker("Edit scope"));
            gap(scope, 8);
            scope.addView(picker("Edit scope", scopes), flex());
            document.addView(scope);
        }
        HorizontalScrollView pane = wide ? null : new HorizontalScrollView(activity);
        LinearLayout strip = box(true);
        pad(strip, inset, wide ? 10 : 7, inset, 0);
        if (wide) document.addView(strip);
        else {
            pane.setHorizontalScrollBarEnabled(false);
            pane.setHorizontalFadingEdgeEnabled(true);
            pane.setFadingEdgeLength(dp(18));
            pane.addView(strip);
            document.addView(pane);
        }
        int remaining = dp(documentWidth - 2 * inset);
        JSONArray items = frame.optJSONArray("tabs");
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            boolean on = row.optBoolean("selected");
            TextView tab = action(row, on ? mint : dim);
            tab.setTextSize(wide ? 12.5f : 12);
            tab.setSelected(on);
            pad(tab,0,0,0,0);
            LinearLayout item = box(false);
            item.addView(tab);
            View marker = new View(activity);
            if (on) marker.setBackgroundColor(mint);
            item.addView(marker, -1, dp(2));
            if (wide) {
                item.measure(0, 0);
                if (strip.getChildCount() > 0 && item.getMeasuredWidth() + dp(15) > remaining) {
                    strip = box(true);
                    pad(strip, inset, 5, inset, 0);
                    document.addView(strip);
                    remaining = dp(documentWidth - 2 * inset);
                }
                remaining -= item.getMeasuredWidth() + (strip.getChildCount() == 0 ? 0 : dp(15));
            }
            if (strip.getChildCount() > 0) gap(strip, wide ? 15 : 14);
            // Keep the underline the width of this label when the strip wraps.
            strip.addView(item, wide ? item.getMeasuredWidth() : -2, -2);
            if (on && pane != null) pane.post(() -> pane.scrollTo(Math.max(0, item.getLeft() - (pane.getWidth() - item.getWidth()) / 2), 0));
        }
    }

    private void compose(LinearLayout document) {
        JSONObject layers = tool("layers");
        if (layers != null) {
            document.addView(button("Include configurations", "layers", blue, () -> choose(layers)));
            rule(document);
        }
        boolean populated = frame.optJSONArray("nodes").length() > 0;
        if (populated || wide || tool("base") != null) {
            boolean split = wide ? documentWidth > 540 : width > 560;
            int inspectorWidth = Math.max(202, Math.min(268, Math.round(documentWidth * .34f)));
            int canvasWidth = documentWidth - (split ? inspectorWidth + 1 : 0);
            LinearLayout work = split ? equalHeightRow() : box(false);
            work.setGravity(Gravity.TOP);
            LinearLayout inspector = box(false);
            int inset = large ? 20 : 14;
            pad(inspector, inset, 8, inset, inset);
            renderRows(inspector, frame.optJSONArray("rows"));
            View graph = graph(canvasWidth);
            if (split) {
                work.addView(graph, flex());
                rule(work);
                work.addView(inspector, dp(inspectorWidth), -2);
            } else {
                work.addView(graph);
                rule(work);
                work.addView(inspector);
            }
            document.addView(work);
            rule(document);
            if (frame.optBoolean("focus") && !split) {
                inspector.post(() -> {
                    if (!inspector.isAttachedToWindow()) return;
                    android.graphics.Rect pos = new android.graphics.Rect();
                    inspector.getDrawingRect(pos);
                    content.offsetDescendantRectToMyCoords(inspector, pos);
                    scroll.smoothScrollTo(0, pos.top - dp(12));
                });
            }
        }
        if (tool("filter") == null) return;
        LinearLayout tray = box(false);
        pad(tray, trayInset(), large ? 16 : 14, trayInset(), large ? 20 : 13);
        LinearLayout intro = box(false);
        intro.addView(label("Find & add", 13.5f, text, true));
        gap(intro, 3);
        intro.addView(label("Haenix setups group related settings. Combine several, once each.", 12, dim, false));
        search = new EditText(activity);
        search.setSingleLine();
        search.setTextSize(wide ? 13 : 16);
        search.setTextColor(text);
        search.setHintTextColor(dim);
        search.setHint(tool("filter").optString("title"));
        search.setText(frame.optString("filter"));
        search.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        search.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        search.setMinimumHeight(dp(48));
        pad(search, 9, 0, 9, 0);
        surface(search, paper, line, 6);
        search.setOnFocusChangeListener((v,focused) -> surface(v, paper, focused ? primary : line, 6));
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                search.removeCallbacks(filterTask);
                search.postDelayed(filterTask, 160);
            }
        });
        search.setOnEditorActionListener((v,id,event) -> {
            if (id != EditorInfo.IME_ACTION_SEARCH) return false;
            hideKeyboard();
            return true;
        });
        if (wide && documentWidth >= 500 * Math.max(1f, activity.getResources().getConfiguration().fontScale)) {
            LinearLayout heading = box(true);
            heading.addView(intro, flex());
            gap(heading, 10);
            heading.addView(search, dp(Math.min(235, documentWidth / 3)), -2);
            tray.addView(heading);
        } else {
            tray.addView(intro);
            gap(tray, 10);
            tray.addView(search);
        }
        gap(tray, 12);
        cards = box(false);
        tray.addView(cards);
        document.addView(tray);
        drawCards();
    }

    private final Runnable filterTask = new Runnable() {
        @Override public void run() {
            if (search == null || activity.busy || tool("filter") == null) return;
            String value = search.getText().toString();
            if (!value.equals(frame.optString("filter"))) submitValue(tool("filter"), value);
        }
    };

    private void hideKeyboard() {
        if (search == null || !search.hasFocus()) return;
        activity.getSystemService(InputMethodManager.class).hideSoftInputFromWindow(search.getWindowToken(), 0);
        search.clearFocus();
    }

    private int trayInset() { return large ? 22 : width > 815 ? 17 : 13; }

    // In a ScrollView, match-parent children can collapse before their wrapping
    // siblings have been measured. Size the row from its content, then stretch.
    private LinearLayout equalHeightRow() {
        LinearLayout row = new LinearLayout(activity) {
            @Override protected void onMeasure(int w, int h) {
                super.onMeasure(w, h);
                for (int i = 0; i < getChildCount(); i++) {
                    View child = getChildAt(i);
                    if (child instanceof Space || child.getMeasuredHeight() == getMeasuredHeight()) continue;
                    child.measure(MeasureSpec.makeMeasureSpec(child.getMeasuredWidth(), MeasureSpec.EXACTLY),
                        MeasureSpec.makeMeasureSpec(getMeasuredHeight(), MeasureSpec.EXACTLY));
                }
            }
        };
        row.setOrientation(LinearLayout.HORIZONTAL);
        return row;
    }

    private void drawCards() {
        cards.removeAllViews();
        float scale = Math.max(1f, activity.getResources().getConfiguration().fontScale);
        int available = documentWidth - 2 * trayInset();
        int spacing = large ? 11 : width > 815 ? 8 : 6;
        int columns = Math.max(1, (int)((available + spacing) / ((wide ? 156 : 140) * scale + spacing)));
        JSONArray items = frame.optJSONArray("cards");
        // Balance the last row so a single setup isn't stranded under six narrow cards.
        if (wide && items.length() > 0) {
            int rows = (items.length() + columns - 1) / columns;
            columns = (items.length() + rows - 1) / rows;
        }
        for (int i = 0; i < items.length(); i += columns) {
            LinearLayout row = equalHeightRow();
            if (i > 0) gap(cards, spacing);
            cards.addView(row);
            for (int j = 0; j < columns; ++j) {
                if (j > 0) gap(row, spacing);
                JSONObject entry = items.optJSONObject(i+j);
                if (entry == null) { row.addView(new Space(activity), flex()); continue; }
                String kind = entry.optString("kind");
                LinearLayout card = box(true);
                if (large) pad(card, 11, 10, 11, 10);
                else pad(card,8,8,7,8);
                surface(card,paper,line,7);
                card.setMinimumHeight(dp(56));
                row.addView(card, flex());
                card.addView(tile(entry.optString("icon"), width < 420 ? 22 : 26));
                gap(card,6);
                LinearLayout body = box(false);
                body.addView(label(entry.optString("title"), large ? 13 : 12, text, true));
                gap(body, 2);
                body.addView(label(entry.optString("note"), large ? 12 : 11.5f, dim, false));
                card.addView(body, flex());
                gap(card,4);
                card.addView(icon(kind.equals("button") ? "arrow" : kind,dim,14));
                String verb = kind.equals("add") ? "Add " : kind.equals("edit") ? "Edit " : "";
                click(card, verb + entry.optString("title") + ", " + entry.optString("note"), () -> choose(entry));
            }
        }
    }
    private View graph(int canvasWidth) {
        JSONArray nodes = frame.optJSONArray("nodes");
        boolean compact = canvasWidth < 435;
        FrameLayout board = new FrameLayout(activity);
        LinearLayout bar = box(true);
        pad(bar, compact ? 14 : 18, 0, compact ? 8 : 12, 0);
        bar.addView(kicker("Setups"));
        gap(bar, 8);
        TextView count = label(Integer.toString(nodes.length()), 11, dim, false);
        pad(count,6,2,6,2);
        surface(count, soft, 0, 5);
        bar.addView(count);
        bar.addView(new Space(activity), flex());
        SetupCanvas graph = new SetupCanvas(activity, line, mint, dp(16));
        board.addView(graph, -1, -1);
        if (wide) graph.setBackgroundColor(dark ? 0xff0b0b0b : 0xfffdfdfd);
        else bar.setBackgroundColor(paper);
        if (nodes.length() > 0) {
            TextView arrange = button("Auto arrange", "arrange", dim, graph::arrange);
            arrange.setTextSize(11.5f);
            bar.addView(arrange);
        }
        bar.setMinimumHeight(dp(48));
        board.addView(bar, -1, -2);
        int edge = compact ? 10 : 18;
        int left = nodes.length() > 0 ? edge : Math.round(.05f * canvasWidth);
        if (wide) {
            pad(graph, left, 51, edge, 15);
            int step = compact ? 94 : 106;
            // Leave room for the first setup choices on short landscape tablets.
            int minimum = dp(compact ? 292 : 364);
            if (nodes.length() == 0 && tool("filter") != null) {
                minimum = Math.min(minimum, Math.max(dp(214), scroll.getHeight() / 3));
            }
            graph.setMinimumHeight(Math.max(minimum, dp(step * nodes.length() + 70)));
        } else {
            pad(graph, 13, 54, 13, 18);
            graph.setMinimumHeight(dp(236));
        }
        LinearLayout items = box(false);
        if (nodes.length() == 0) {
            JSONObject base = tool("base");
            TextView empty = base == null ? button(wide ? "+  Add your first setup" : "Add your first setup", wide ? "" : "add", dim, () -> {
                search.requestFocus();
                activity.getSystemService(InputMethodManager.class).showSoftInput(search, InputMethodManager.SHOW_IMPLICIT);
            }) : action(base, blue);
            if (wide) {
                empty.setMinimumHeight(dp(78));
                GradientDrawable outline = new GradientDrawable();
                outline.setColor(paper);
                outline.setCornerRadius(dp(7));
                outline.setStroke(dp(1), line, dp(4), dp(3));
                empty.setBackground(new RippleDrawable(ColorStateList.valueOf(soft), outline, null));
            } else surface(empty, paper, line, 8);
            items.addView(empty);
        }
        for (int i = 0; i < nodes.length(); i++) {
            JSONObject node = nodes.optJSONObject(i);
            String symbol = node.optString("icon");
            LinearLayout card = box(true);
            if (wide) items.addView(new Space(activity), new LinearLayout.LayoutParams(1, 0, i == 0 ? .5f : 1));
            else if (i > 0) gap(items, 14);
            if (!compact && wide) pad(card,12,11,12,11);
            else pad(card,8,10,7,10);
            card.setMinimumHeight(dp(69));
            card.addView(tile(symbol, 30));
            gap(card,7);
            LinearLayout title = box(false);
            title.addView(single(node.optString("title"), 13, text));
            gap(title, 3);
            title.addView(single(node.optString("note"), 11.5f, dim));
            card.addView(title,flex());
            boolean selected = node.optBoolean("selected");
            surface(card, paper, selected ? tone(symbol) : line, 10);
            card.setSelected(selected);
            click(card, "Edit " + node.optString("title") + ", " + node.optString("note"), () -> choose(node));
            items.addView(card);
            graph.node(card, tone(symbol));
        }
        if (wide) {
            int sourceWidth = nodes.length() == 0 ? Math.round(.43f * canvasWidth)
                : compact ? Math.round(.44f * canvasWidth) : Math.min(224, Math.round(.41f * canvasWidth));
            if (nodes.length() > 0) items.addView(new Space(activity), new LinearLayout.LayoutParams(1, 0, .5f));
            graph.addView(items, dp(sourceWidth), nodes.length() > 0 ? -1 : -2);
            graph.addView(new Space(activity), flex());
        } else {
            graph.addView(items, flex());
            gap(graph, 30);
        }
        JSONObject root = tool("root");
        LinearLayout config = box(false);
        if (wide && !compact) pad(config, 15, 15, 15, 15);
        else pad(config,10,13,10,13);
        surface(config, tint, mint, 10);
        TextView tag = kicker("Configuration");
        tag.setTextColor(mint);
        tag.setTextSize(10);
        if (wide && !compact) {
            LinearLayout heading = box(true);
            heading.addView(icon("layers", mint, 16));
            gap(heading, 7);
            heading.addView(tag);
            config.addView(heading);
        } else config.addView(tag);
        gap(config, 9);
        TextView name = label(root.optString("title"), wide && !compact ? 16 : 15, text, true);
        name.setMaxLines(3);
        name.setEllipsize(TextUtils.TruncateAt.END);
        config.addView(name);
        gap(config, 4);
        config.addView(label(nodes.length() + (nodes.length() == 1 ? " setup" : " setups"), 12, dim, false));
        gap(config,10);
        rule(config);
        gap(config,10);
        LinearLayout hosts = box(true);
        hosts.addView(icon("server", dim, 14));
        gap(hosts,5);
        hosts.addView(single(root.optString("note"),12,text), flex());
        config.addView(hosts);
        click(config, "Inspect " + root.optString("title"), () -> choose(root));
        config.setSelected(root.optBoolean("selected"));
        if (wide) {
            int rootWidth = compact ? Math.round(.39f * canvasWidth) : Math.min(196, Math.round(.36f * canvasWidth));
            graph.addView(config, dp(rootWidth), -2);
        } else graph.addView(config, flex());
        graph.target(config);
        return board;
    }

    private void renderRows(LinearLayout area, JSONArray rows) {
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            String kind = row.optString("kind");
            String title = row.optString("title");
            String note = row.optString("note");
            boolean active = !row.optString("event").isEmpty();
            if (kind.equals("configuration")) {
                i = fleet(area, rows, i);
            } else if (kind.equals("column")) {
                i = matrix(area, rows, i);
            } else if (kind.equals("included")) {
                gap(area, 10);
                TextView heading = label(title, 13, text, true);
                heading.setAccessibilityHeading(true);
                area.addView(heading);
                if (!note.isEmpty()) {
                    gap(area, 4);
                    area.addView(label(note, 12, dim, false));
                }
            } else if (kind.equals("assign")) {
                gap(area, 16);
                LinearLayout assign = box(true);
                assign.setGravity(Gravity.CENTER);
                assign.setMinimumHeight(dp(48));
                assign.addView(label(title, 12, text, true));
                gap(assign, 7);
                assign.addView(icon("arrow", text, 16));
                surface(assign, paper, line, 7);
                click(assign, title, () -> choose(row));
                area.addView(assign);
            } else if (kind.equals("scope")) {
                gap(area,12);
                rule(area);
                gap(area,10);
                area.addView(kicker("Edit scope"));
                gap(area,6);
                JSONObject other = rows.optJSONObject(++i);
                area.addView(segments(new JSONArray().put(row).put(other)));
                gap(area, 5);
                area.addView(label(row.optBoolean("selected") ? note : other.optString("note"), 11.5f, dim, false));
            } else if (kind.equals("field")) {
                gap(area,10);
                area.addView(label(title,12,text,true));
                gap(area,6);
                TextView value = button(row.optJSONArray("inputs").optJSONObject(0).optString("value"), "", text,
                    () -> choose(row));
                value.setContentDescription(title + ", " + value.getText());
                value.setGravity(Gravity.CENTER_VERTICAL);
                value.setTextSize(wide ? 13 : 16);
                value.setTypeface(Typeface.DEFAULT);
                value.setCompoundDrawablesWithIntrinsicBounds(null,null,new ComposerIcon("down",dim,dp(16)),null);
                surface(value, paper, line, 6);
                area.addView(value);
                if (!note.isEmpty()) area.addView(label(note,12,danger,false));
            } else if (kind.equals("inherit") || kind.equals("remove")) {
                if (kind.equals("remove")) gap(area,10);
                TextView link = button(title,kind.equals("remove") ? "remove" : "",kind.equals("remove") ? danger : blue,
                    () -> choose(row));
                LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-2, -2);
                params.gravity = Gravity.CENTER_HORIZONTAL;
                area.addView(link, params);
            } else if (kind.equals("code")) {
                if (title.isEmpty()) continue;
                TextView code = label(title,12,text,false);
                code.setTypeface(Typeface.MONOSPACE);
                code.setTextIsSelectable(true);
                pad(code,9,12,9,12);
                gap(area,10);
                surface(code,canvas,line,7);
                area.addView(code);
            } else {
                boolean heading = kind.equals("header") || kind.equals("inspector");
                boolean main = kind.equals("primary");
                boolean warning = kind.equals("warning");
                LinearLayout card = box(true);
                if (i > 0 && !heading && !main && !warning) rule(area);
                if (main || warning) gap(area,10);
                pad(card,main || warning ? 10 : 0,heading ? 12 : 9,main || warning ? 10 : 0,9);
                if (!row.optString("icon").isEmpty()) {
                    card.addView(tile(row.optString("icon"),heading ? 36 : 26));
                    gap(card,9);
                }
                LinearLayout body = box(false);
                int color = main ? Color.WHITE : warning ? danger : text;
                TextView name = label(title, heading ? 17 : 13, color, active || heading || warning);
                if (heading) name.setAccessibilityHeading(true);
                body.addView(name);
                if (!note.isEmpty()) {
                    gap(body,3);
                    body.addView(label(note, 12, main ? Color.WHITE : dim, false));
                }
                card.addView(body, flex());
                if (active && !heading) {
                    card.setMinimumHeight(dp(48));
                    gap(card,6);
                    card.addView(icon(main || kind.equals("jump") ? "arrow" : "edit", main ? Color.WHITE : dim, 15));
                    surface(card, main ? primary : 0, 0, 7);
                    click(card, title + (note.isEmpty() ? "" : ", " + note), () -> choose(row));
                } else if (warning) surface(card, soft, 0, 8);
                area.addView(card);
            }
        }
    }

    private int fleet(LinearLayout area, JSONArray rows, int start) {
        SetupCanvas group = new SetupCanvas(activity, line, mint, dp(16));
        pad(group, 0, 9, 0, 9);
        area.addView(group);
        JSONObject row = rows.optJSONObject(start);
        LinearLayout config = box(false);
        pad(config, 11, 13, 11, 13);
        config.addView(kicker("Configuration"));
        gap(config, 6);
        config.addView(label(row.optString("title"), 15, text, true));
        gap(config, 5);
        config.addView(label(row.optString("note"), 12, dim, false));
        surface(config, tint, mint, 10);
        click(config, row.optString("title") + ", " + row.optString("note"), () -> choose(row));
        group.addView(config, flex());
        group.target(config);
        gap(group, 28);
        LinearLayout hosts = box(false);
        group.addView(hosts, flex());
        int i = start + 1;
        while (i < rows.length()) {
            JSONObject host = rows.optJSONObject(i);
            boolean vacant = host.optString("kind").equals("vacant");
            if (!vacant && !host.optString("kind").equals("machine")) break;
            if (hosts.getChildCount() > 0) gap(hosts, 9);
            TextView name = button(host.optString("title"), vacant ? "add" : "server", vacant ? dim : text, () -> choose(host));
            name.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            surface(name, paper, line, 8);
            hosts.addView(name);
            group.machine(name, vacant ? line : blue);
            ++i;
        }
        return i - 1;
    }

    private int matrix(LinearLayout area, JSONArray rows, int start) {
        HorizontalScrollView pane = new HorizontalScrollView(activity);
        LinearLayout table = box(false);
        pane.addView(table);
        area.addView(pane);
        int i = start;
        LinearLayout line = box(true);
        line.addView(kicker("Configuration"),dp(146),-2);
        table.addView(line);
        while (i < rows.length()) {
            JSONObject row = rows.optJSONObject(i);
            String kind = row.optString("kind");
            if (kind.equals("column")) {
                TextView heading = single(row.optString("title"), 12, dim);
                heading.setGravity(Gravity.CENTER);
                line.addView(heading, dp(106), dp(40));
            } else if (kind.equals("axis")) {
                rule(table);
                line = box(true);
                table.addView(line);
                TextView title = action(row, text);
                title.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
                pad(title, 0, 2, 8, 2);
                line.addView(title, dp(146), -2);
            } else if (kind.equals("cell")) {
                boolean on = row.optBoolean("selected");
                LinearLayout cell = box(true);
                cell.setMinimumHeight(dp(48));
                cell.setGravity(Gravity.CENTER);
                cell.addView(icon(on ? "check" : "add", on ? mint : dim, 16));
                cell.setSelected(on);
                click(cell, row.optString("title") + (on ? ", assigned" : ", unassigned"), () -> choose(row));
                surface(cell, on ? tint : 0, on ? mint : 0, 6);
                line.addView(cell,dp(106),-2);
            } else break;
            ++i;
        }
        return i - 1;
    }

    private void submitValue(JSONObject row, String value) {
        try {
            String key = row.getJSONArray("inputs").getJSONObject(0).getString("key");
            activity.submit(row.optString("event"), new JSONArray().put(new JSONObject().put("key",key).put("value",value)));
        } catch (JSONException error) { failure("Could not read the field."); }
    }

    private void choose(JSONObject row) {
        if (activity.busy) return;
        hideKeyboard();
        if ("field".equals(row.optString("kind")) &&
                row.optJSONArray("inputs").optJSONObject(0).optJSONArray("choices").length() > 0) {
            JSONObject spec = row.optJSONArray("inputs").optJSONObject(0);
            JSONArray choices = spec.optJSONArray("choices");
            String[] names = new String[choices.length()];
            int current = -1;
            for (int i = 0; i < names.length; i++) {
                names[i] = choices.optString(i);
                if (names[i].equals(spec.optString("value"))) current = i;
            }
            new AlertDialog.Builder(activity).setTitle(row.optString("title"))
                .setSingleChoiceItems(names, current, (d,i) -> { d.dismiss(); submitValue(row,names[i]); })
                .setNegativeButton("Cancel", null).show();
            return;
        }
        String confirm = row.optString("confirm");
        JSONArray inputs = row.optJSONArray("inputs");
        if (inputs.length() == 0 && confirm.isEmpty()) {
            activity.submit(row.optString("event"), new JSONArray());
            return;
        }
        LinearLayout form = box(false);
        form.setPadding(dp(24), dp(8), dp(24), dp(8));
        if (!confirm.isEmpty()) form.addView(label(confirm, 16, text, false));
        View[] fields = new View[inputs.length()];
        for (int i = 0; i < inputs.length(); i++) {
            JSONObject spec = inputs.optJSONObject(i);
            JSONArray items = spec.optJSONArray("choices");
            String value = spec.optString("value");
            TextView caption = label(spec.optString("label"), 14, mint, true);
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
