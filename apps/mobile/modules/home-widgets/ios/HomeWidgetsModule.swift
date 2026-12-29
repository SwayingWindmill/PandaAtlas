import ExpoModulesCore
import WidgetKit

/// What expo-widgets does not tell: which widgets are on the home screen.
public class HomeWidgetsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("HomeWidgets")

    AsyncFunction("placed") { (promise: Promise) in
      WidgetCenter.shared.getCurrentConfigurations { result in
        switch result {
        case .success(let widgets):
          promise.resolve(widgets.map { ["name": $0.kind, "family": "\($0.family)"] })
        case .failure(let error):
          promise.reject(error)
        }
      }
    }
  }
}
