// Full page navigation, kept in one place so tests can replace it: jsdom cannot
// navigate, and window.location cannot be mocked there.
export function goTo(url) {
  window.location.href = url;
}

export function reloadPage() {
  window.location.reload();
}
