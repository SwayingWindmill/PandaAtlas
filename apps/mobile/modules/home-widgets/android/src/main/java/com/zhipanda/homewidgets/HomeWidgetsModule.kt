package com.zhipanda.homewidgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** expo-widgets writes the name of a widget here in the manifest, and what a widget was last given under a key of its own. */
private const val NAME = "expo.modules.widgets.NAME"
private const val STORE = "expo.modules.widgets"

/** What expo-widgets does not tell: which widgets are on the home screen, and how large the launcher made them. */
class HomeWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun providers(): Map<String, ComponentName> =
    AppWidgetManager.getInstance(context).installedProviders.filter { it.provider.packageName == context.packageName }.mapNotNull { info ->
      val told = context.packageManager.getReceiverInfo(info.provider, PackageManager.GET_META_DATA).metaData
      told?.getString(NAME)?.let { name -> name to info.provider }
    }.toMap()

  override fun definition() = ModuleDefinition {
    Name("HomeWidgets")

    // Held upright, a widget is as narrow and as high as the launcher ever makes it.
    AsyncFunction("placed") {
      val manager = AppWidgetManager.getInstance(context)
      providers().flatMap { (name, provider) ->
        manager.getAppWidgetIds(provider).map { id ->
          val options = manager.getAppWidgetOptions(id)
          mapOf(
            "name" to name,
            "width" to options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH),
            "height" to options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
          )
        }
      }
    }

    Function("canPin") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    // The launcher asks the fan, who may still say no.
    Function("pin") { name: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val provider = providers()[name] ?: return@Function false
      AppWidgetManager.getInstance(context).requestPinAppWidget(provider, null, null)
    }

    AsyncFunction("props") { name: String ->
      context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString("__expo_widgets_${name}_props", null)
    }
  }
}
