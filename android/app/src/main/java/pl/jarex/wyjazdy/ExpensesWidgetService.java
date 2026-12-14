package pl.jarex.wyjazdy;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

/** Dostarcza wiersze do przewijanej listy w widżecie „Wszystkie wydatki”. */
public class ExpensesWidgetService extends RemoteViewsService {
    static final String EXTRA_COMPACT = "compact";
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext(), intent.getBooleanExtra(EXTRA_COMPACT, false));
    }

    static class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private JSONArray items = new JSONArray();
        private WidgetUpdater.Style st;
        private final boolean compact;

        Factory(Context ctx, boolean compact) { this.ctx = ctx; this.compact = compact; }

        @Override public void onCreate() { load(); }
        @Override public void onDataSetChanged() { load(); }
        @Override public void onDestroy() { items = new JSONArray(); }
        @Override public int getCount() { return items.length(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }

        private void load() {
            JSONObject d = WidgetUpdater.readData(ctx);
            st = WidgetUpdater.style(d);
            JSONArray all = d != null ? d.optJSONArray("all") : null;
            items = all != null ? all : new JSONArray();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), compact ? R.layout.widget_balance_row : R.layout.widget_expense_row);
            JSONObject e = items.optJSONObject(position);
            if (e == null || st == null) return v;
            boolean tr = e.optBoolean("tr", false);
            v.setTextViewText(R.id.er_icon, tr ? "↔" : QuickAddActivity.emoji(e.optString("c", "")));
            v.setTextViewText(R.id.er_title, e.optString("t", ""));
            v.setTextViewText(R.id.er_sub, e.optString("s", ""));
            v.setTextViewText(R.id.er_amount, e.optString("a", ""));
            v.setTextColor(R.id.er_title, st.row);
            v.setTextColor(R.id.er_sub, st.label);
            v.setTextColor(R.id.er_amount, tr ? st.pos : st.value);
            v.setOnClickFillInIntent(R.id.er_root, new Intent());
            return v;
        }
    }
}
