// On Windows the focused WebView child can disagree with its native parent.
// Minimization is authoritative; either genuine focus signal can wake the view.
export function renderForeground(nativeFocused,webviewFocused,minimized){return !minimized&&(nativeFocused||webviewFocused)}
