import { useApp } from "../context/AppContext";
import { pathFor } from "../lib/routes";

export default function PageLink({ page, id, children, ...props }) {
  const { navigate } = useApp();
  return <a {...props} href={pathFor(page, id)} onClick={event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    navigate(page, id);
  }}>{children}</a>;
}
