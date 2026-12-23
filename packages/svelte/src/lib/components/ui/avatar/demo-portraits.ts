/** Drawn pictures for the stories and the specimen: SVG data, so no file is fetched and no real face is shown. */
const picture = (ground: string, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="${ground}"/>${body}</svg>`,
  )}`;
const person = (skin: string, hair: string, coat: string) =>
  `<path d="M12 96c0-22 16-32 36-32s36 10 36 32z" fill="${coat}"/><circle cx="48" cy="42" r="19" fill="${skin}"/><path d="M27 44c-2-20 9-28 21-28s23 8 21 28c-4-12-10-15-21-15s-17 3-21 15z" fill="${hair}"/>`;

export const PORTRAIT = picture(
  "#b9d3c6",
  person("#a86f4b", "#2b1d16", "#33507a"),
);
export const PORTRAIT_2 = picture(
  "#e7c9a5",
  person("#e8b893", "#7a4423", "#5d6b4a"),
);
/** A picture as pale as the page: only its inner edge gives it a shape. */
export const PALE_PORTRAIT = picture(
  "#ffffff",
  person("#ececec", "#dcdcdc", "#f0f0f0"),
);
/** Data that is no picture: it fails without a request. */
export const BROKEN_PICTURE = "data:image/png;base64,AAAA";
