/**
 * The single place that navigates away from SunoSaathi. Kept as an object so
 * tests can replace `open` and assert exactly which URL would be opened.
 */
export const opener = {
  open(url: string, target: "_self" | "_blank" = "_self"): void {
    if (target === "_blank") {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = url;
    }
  },
};
