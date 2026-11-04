import { useApp } from "../AppData";
export default function Toast() {
  const { toast } = useApp();
  return <div className={"toast" + (toast ? " show" : "")} role="status">{toast}</div>;
}
