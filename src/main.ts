import "./ui/styles.css";
import { CampusEngine } from "./core/Engine";

const root = document.getElementById("canvas-root");
if (root) {
  new CampusEngine(root);
}
