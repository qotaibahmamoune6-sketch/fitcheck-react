import { lookImage } from "./looks";
import feedPhoto from "./assets/figma/feed.jpg";
import story1 from "./assets/figma/story1.jpg";
import story2 from "./assets/figma/story2.jpg";
import story3 from "./assets/figma/story3.jpg";
import publishPhoto from "./assets/figma/publish.jpg";
import redoPhoto from "./assets/figma/redo.jpg";
import mePhoto from "./assets/figma/me.jpg";

export const ME_PHOTO = mePhoto;

/* Demo data: fictional pseudonyms. Photos come from the Figma board the user provided (origin to confirm, see ROADMAP). */

export const OCCASIONS = ["School", "Beach", "Party", "Other"];

export const REACTIONS = [
  { key: "fire", emoji: "🔥", label: "Fire" },
  { key: "hundred", emoji: "💯", label: "Perfect" },
  { key: "ice", emoji: "🧊", label: "Cool" },
  { key: "skull", emoji: "💀", label: "Iconic" },
];

export const ME = { pseudo: "adam.fitcheck", name: "Adam", bio: "Fashion Lover", followers: "12.5K", following: 245 };

const img = (bg, items) => lookImage({ bg, items });

export const LOOKS = [
  {
    id: "l1", user: "fit_noa", title: "Brown suede", occasion: "School", kind: "Mstory", hoursLeft: 0, minutesLeft: 8, audience: "Squad",
    avatar: story1, alt: "Brown suede jacket, white T-shirt and dark wide jeans", image: feedPhoto,
  },
  {
    id: "l2", user: "lou.wear", title: "Green knit", occasion: "School", kind: "Mstory", hoursLeft: 3, audience: "Squad",
    avatar: story2, alt: "Dark green sweater over a white collar, black wide trousers and a brown bag", image: story2,
  },
  {
    id: "l3", user: "sacha.fits", title: "Sea breeze", occasion: "Beach", kind: "Dstory", hoursLeft: 9, audience: "Public",
    avatar: story3, alt: "Cream linen shirt and beige trousers on a beach path", image: story3,
  },
  {
    id: "l4", user: "ines.layers", title: "Night out", occasion: "Party", kind: "Dstory", hoursLeft: 11, audience: "Squad",
    alt: "Illustration: black bomber, dark trousers and green sneakers",
    image: img("#e5f3e8", [{ shape: "bomber", fill: "#192b23" }, { shape: "pants", fill: "#3b4a42" }, { shape: "shoes", fill: "#335d46", alt: "#ffffff" }]),
  },
];

/* Stories row on Fil: one circle per author, labelled with the story format. */
export const STORIES = LOOKS.slice(0, 3).map((l) => ({ user: l.user, kind: l.kind, image: l.avatar || l.image }));

/* What the user can pick on Publish: photo storage is not built yet, so they pick an illustration. */
export const SAMPLE_LOOKS = [
  { id: "s0", alt: "Olive jacket, white top and taupe wide trousers", image: publishPhoto },
  { id: "s1", alt: "Illustration: purple jacket and dark trousers", image: img("#e5f3e8", [{ shape: "jacket", fill: "#335d46" }, { shape: "pants", fill: "#192b23" }, { shape: "shoes", fill: "#ffffff", alt: "#6e9b7d" }]) },
  { id: "s2", alt: "Illustration: white shirt and wide jeans", image: img("#dfefe2", [{ shape: "shirt", fill: "#ffffff", alt: "#9cb7a4" }, { shape: "wide", fill: "#5b6fa8" }, { shape: "loafers", fill: "#192b23", alt: "#6e9b7d" }]) },
  { id: "s3", alt: "Illustration: lilac top and shorts", image: img("#edf2ea", [{ shape: "top", fill: "#9cb7a4" }, { shape: "shorts", fill: "#192b23" }, { shape: "shoes", fill: "#ffffff", alt: "#335d46" }]) },
];

export const MY_LOOKS = [
  { id: "m1", title: "Green knit", occasion: "School", alt: "Dark green sweater over a white collar and black wide trousers", image: story2 },
  { id: "m2", title: "Lilac layers", occasion: "Party", alt: "Illustration: lilac jacket and black trousers", image: img("#edf2ea", [{ shape: "jacket", fill: "#9cb7a4" }, { shape: "pants", fill: "#192b23" }, { shape: "loafers", fill: "#192b23", alt: "#6e9b7d" }]) },
  { id: "m4", title: "Duo layers", occasion: "Redo", alt: "Grey cardigan with green cargo trousers, beige trench coat with blue jeans", image: redoPhoto },
  { id: "m3", title: "Shore walk", occasion: "Beach", alt: "Cream linen shirt and beige trousers", image: story3 },
];
