package pl.jarex.wyjazdy;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

/** Widżet „Wszystkie wydatki”: przewijana lista wydatków wybranego wyjazdu. */
public class ExpensesWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) WidgetUpdater.updateExpenses(context, mgr, id);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && WidgetUpdater.ACTION_NEXT.equals(intent.getAction())) {
            WidgetUpdater.nextTrip(context);
            return;
        }
        super.onReceive(context, intent);
    }
}
