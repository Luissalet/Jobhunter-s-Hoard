import { useRef, useState } from "react";
import { familyCopy } from "../family.js";
import Icon from "./Icon.jsx";

export default function WorkspaceNavigation({ items, tab, navigate, jobCount }) {
  const [expanded, setExpanded] = useState(false);
  const more = useRef(null);

  function close() {
    setExpanded(false);
    more.current?.focus();
  }

  function button([id, label, icon], secondary = false) {
    return <button key={id} type="button" aria-current={tab === id ? "page" : undefined}
      className={"nav-item" + (tab === id ? " active" : "") + (id === "stats" ? " nav-secondary" : "")}
      onClick={() => {
        if (secondary && expanded) close();
        else setExpanded(false);
        navigate(id);
      }}>
      <Icon name={icon} />
      <span>{label}</span>
      {id === "pipeline" && jobCount > 0 && <span className="nav-count">{jobCount}</span>}
    </button>;
  }

  return <nav className="workspace-nav" aria-label={familyCopy("Navegación principal", "Main navigation")} onKeyDown={(event) => {
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      close();
    }
  }}>
    {items.slice(0, 2).map((item) => button(item))}
    <button type="button" className="nav-item workspace-more" ref={more}
      aria-label={familyCopy("Más secciones", "More sections")} aria-expanded={expanded} aria-controls="workspace-other-sections"
      onClick={() => setExpanded(!expanded)}>
      <Icon name="menu" />
      {familyCopy("Más", "More")}
    </button>
    <div id="workspace-other-sections" className="workspace-other-sections" data-expanded={expanded}>
      {items.slice(2).map((item) => button(item, true))}
    </div>
  </nav>;
}
