import { FamilyLinks } from "../family.js";

const APPS = { gamerhoard: "GamerHoard", cookhoard: "CookHoard", homehoard: "HomeHoard", mcpblender: "Blender" };
export const appName = (uri) => { const id = /^hoard:\/\/([^/]+)/.exec(uri || "")?.[1] || ""; return APPS[id] || (id ? id[0].toUpperCase() + id.slice(1) : ""); };

/** A thing of another app, by its name. It opens there; Space shows it here. */
export default function ThingLink({ uri, title }) {
  if (!title) return <FamilyLinks as="span" className="romper">{uri}</FamilyLinks>;
  return <a className="enlace" href={uri} data-hoard-thing={uri.split("#")[0]} data-hoard-title={title} title={title}
    onClick={(event) => { const open = window.hoardGestures?.openThing; if (open && uri.startsWith("hoard://")) { event.preventDefault(); void open({ uri, title }); } }}>{title}</a>;
}
