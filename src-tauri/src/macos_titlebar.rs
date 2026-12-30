//! Title-bar click delivery on macOS. The rectangle rule is shared so it can be
//! tested without opening a window.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TitlebarRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// System title-bar classes keep AppKit's own hit testing. A KVO subclass keeps
/// the original name after the `NSKVONotifying_` prefix.
pub fn is_system_titlebar_class(name: &str) -> bool {
    let bare = name.strip_prefix("NSKVONotifying_").unwrap_or(name);
    matches!(
        bare,
        "NSView" | "NSThemeFrame" | "NSTitlebarContainerView" | "NSTitlebarView"
    )
}

/// Full-size content windows draw their own title bar, so AppKit must treat the
/// view as app-owned. Otherwise macOS 27 delays the click while it decides
/// between a single click, a double click, and a window drag.
pub fn opaque_titlebar_rect(full_size_content: bool, bounds: TitlebarRect) -> TitlebarRect {
    if full_size_content {
        bounds
    } else {
        TitlebarRect {
            x: 0.0,
            y: 0.0,
            width: 0.0,
            height: 0.0,
        }
    }
}

#[cfg(target_os = "macos")]
pub fn install_titlebar_click_delivery(window: &tauri::WebviewWindow) {
    let _ = window.with_webview(|webview| {
        unsafe { install_on_webview(webview.inner()) };
    });
}

#[cfg(target_os = "macos")]
unsafe fn install_on_webview(view: *mut std::ffi::c_void) {
    use objc2::runtime::AnyObject;

    if view.is_null() {
        return;
    }
    let mut current = view.cast::<AnyObject>();
    while !current.is_null() {
        install_on_class(current);
        let superview: *mut AnyObject = objc2::msg_send![&*current, superview];
        if superview.is_null() {
            break;
        }
        let class: &objc2::runtime::AnyClass = objc2::msg_send![&*superview, class];
        let name = class.name().to_string_lossy();
        if is_system_titlebar_class(&name) {
            break;
        }
        current = superview;
    }
}

#[cfg(target_os = "macos")]
unsafe fn install_on_class(view: *mut objc2::runtime::AnyObject) {
    use objc2::ffi::class_addMethod;
    use objc2::runtime::{AnyClass, Imp, Sel};

    let class: &AnyClass = objc2::msg_send![&*view, class];
    let name = class.name().to_string_lossy();
    if is_system_titlebar_class(&name) {
        return;
    }
    let selector = Sel::register(c"_opaqueRectForWindowMoveWhenInTitlebar");
    // NSView already implements this selector. A superclass hit is not an override.
    if class_defines_own_method(class, selector) {
        return;
    }
    let implementation: Imp = std::mem::transmute(
        opaque_rect_for_window_move as unsafe extern "C-unwind" fn(
            &objc2::runtime::AnyObject,
            Sel,
        ) -> objc2_foundation::NSRect,
    );
    let types = c"{CGRect={CGPoint=dd}{CGSize=dd}}@:";
    let _ = class_addMethod(
        class as *const AnyClass as *mut AnyClass,
        selector,
        implementation,
        types.as_ptr(),
    );
}

#[cfg(target_os = "macos")]
fn class_defines_own_method(class: &objc2::runtime::AnyClass, selector: objc2::runtime::Sel) -> bool {
    let Some(method) = class.instance_method(selector) else {
        return false;
    };
    let Some(superclass) = class.superclass() else {
        return true;
    };
    match superclass.instance_method(selector) {
        Some(inherited) => method.implementation() as usize != inherited.implementation() as usize,
        None => true,
    }
}

#[cfg(target_os = "macos")]
unsafe extern "C-unwind" fn opaque_rect_for_window_move(
    this: &objc2::runtime::AnyObject,
    _selector: objc2::runtime::Sel,
) -> objc2_foundation::NSRect {
    use objc2::runtime::AnyObject;
    use objc2_app_kit::NSWindowStyleMask;
    use objc2_foundation::{NSPoint, NSRect, NSSize};

    let bounds: NSRect = objc2::msg_send![this, bounds];
    let window: *mut AnyObject = objc2::msg_send![this, window];
    let full_size_content = if window.is_null() {
        false
    } else {
        let mask: NSWindowStyleMask = objc2::msg_send![&*window, styleMask];
        mask.contains(NSWindowStyleMask::FullSizeContentView)
    };
    let claimed = opaque_titlebar_rect(
        full_size_content,
        TitlebarRect {
            x: bounds.origin.x,
            y: bounds.origin.y,
            width: bounds.size.width,
            height: bounds.size.height,
        },
    );
    NSRect::new(
        NSPoint::new(claimed.x, claimed.y),
        NSSize::new(claimed.width, claimed.height),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const BOUNDS: TitlebarRect = TitlebarRect {
        x: 0.0,
        y: 0.0,
        width: 1400.0,
        height: 860.0,
    };

    #[test]
    fn full_size_content_claims_the_view_bounds() {
        assert_eq!(opaque_titlebar_rect(true, BOUNDS), BOUNDS);
    }

    #[test]
    fn native_titlebar_claims_nothing() {
        assert_eq!(
            opaque_titlebar_rect(false, BOUNDS),
            TitlebarRect {
                x: 0.0,
                y: 0.0,
                width: 0.0,
                height: 0.0,
            }
        );
    }

    #[test]
    fn kvo_theme_frame_is_a_system_titlebar_class() {
        assert!(is_system_titlebar_class("NSThemeFrame"));
        assert!(is_system_titlebar_class("NSKVONotifying_NSThemeFrame"));
        assert!(is_system_titlebar_class("NSTitlebarContainerView"));
        assert!(!is_system_titlebar_class("TaoView"));
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn subclass_overrides_the_titlebar_rect_inherited_from_nsview() {
        use objc2::runtime::{AnyClass, AnyObject, Sel};
        use std::sync::OnceLock;

        unsafe fn probe_class() -> &'static AnyClass {
            static CLASS: OnceLock<usize> = OnceLock::new();
            let raw = *CLASS.get_or_init(|| unsafe {
                let superclass = AnyClass::get(c"NSView").expect("NSView");
                let allocated = objc2::ffi::objc_allocateClassPair(
                    superclass as *const AnyClass,
                    c"TWTitlebarClickProbe".as_ptr(),
                    0,
                );
                assert!(!allocated.is_null(), "probe class");
                objc2::ffi::objc_registerClassPair(allocated);
                allocated as usize
            });
            unsafe { &*(raw as *const AnyClass) }
        }

        unsafe {
            let selector = Sel::register(c"_opaqueRectForWindowMoveWhenInTitlebar");
            let nsview = AnyClass::get(c"NSView").expect("NSView");
            let inherited = nsview
                .instance_method(selector)
                .expect("NSView already implements the titlebar selector")
                .implementation();
            let probe = probe_class();
            let view: *mut AnyObject = objc2::msg_send![probe, new];
            assert!(!view.is_null());
            install_on_class(view);
            let installed = probe
                .instance_method(selector)
                .expect("probe selector")
                .implementation();
            let _: () = objc2::msg_send![&*view, release];
            assert_ne!(
                installed as usize, inherited as usize,
                "NSView already implements the selector, so the subclass must still get its own method"
            );
        }
    }
}
