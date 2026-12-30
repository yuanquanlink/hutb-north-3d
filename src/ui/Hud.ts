import { CAMPUS_PLACES, CampusPlace, MoodId } from "../data/campusLayout";
import type { NavMode } from "../core/CameraRig";

export class CampusHud {
  private root: HTMLDivElement;
  private card: HTMLDivElement;
  private walkHint: HTMLDivElement;
  private presetBtns = new Map<string, HTMLButtonElement>();
  private moodBtns = new Map<MoodId, HTMLButtonElement>();
  private modeBtns = new Map<NavMode, HTMLButtonElement>();

  constructor(private handlers: {
    onPreset: (place: CampusPlace) => void;
    onMood: (mood: MoodId) => void;
    onMode: (mode: NavMode) => void;
  }) {
    this.root = document.createElement("div");
    this.root.className = "hud-layer";
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-brand">
          <img src="./hutb-emblem.png" alt="校徽" />
          <strong>湖南工商大学 · 北校区</strong>
          <span>3D</span>
        </div>
        <div class="hud-controls">
          <button type="button" data-mood="day">晴昼</button>
          <button type="button" data-mood="sunset" class="active">雨后</button>
          <button type="button" data-mood="night">蓝调</button>
          <span class="hud-sep"></span>
          <button type="button" data-mode="orbit" class="active">鸟瞰</button>
          <button type="button" data-mode="walk">漫游</button>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="walk-hint" hidden>WASD 移动 · Shift 加速 · 拖拽环视</div>
        <nav class="hud-presets" aria-label="校园视角"></nav>
      </div>
    `;

    this.walkHint = this.root.querySelector(".walk-hint") as HTMLDivElement;
    const presetNav = this.root.querySelector(".hud-presets") as HTMLElement;
    const mainIds = [
      "avenue",
      "overview",
      "west_gate",
      "library",
      "zhuiguang",
      "xiangyang",
      "air_dome",
      "jinshuo",
      "track",
      "zhuimeng",
      "interchange",
    ];
    for (const id of mainIds) {
      const p = CAMPUS_PLACES.find((item) => item.id === id);
      if (!p) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = p.title;
      btn.dataset.place = p.id;
      if (id === "avenue") btn.classList.add("active");
      btn.addEventListener("click", () => {
        this.setActivePreset(p.id);
        this.handlers.onPreset(p);
        this.showCard(p);
      });
      presetNav.appendChild(btn);
      this.presetBtns.set(p.id, btn);
    }

    this.root.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((btn) => {
      const m = btn.dataset.mood as MoodId;
      this.moodBtns.set(m, btn);
      btn.addEventListener("click", () => {
        this.setMood(m);
        this.handlers.onMood(m);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((btn) => {
      const mode = btn.dataset.mode as NavMode;
      this.modeBtns.set(mode, btn);
      btn.addEventListener("click", () => {
        this.setMode(mode);
        this.handlers.onMode(mode);
      });
    });

    this.card = document.createElement("div");
    this.card.className = "place-card";
    this.card.hidden = true;
    document.body.appendChild(this.root);
    document.body.appendChild(this.card);
  }

  setActivePreset(id: string) {
    this.presetBtns.forEach((b, k) => b.classList.toggle("active", k === id));
  }

  setMood(mood: MoodId) {
    this.moodBtns.forEach((b, k) => b.classList.toggle("active", k === mood));
    document.body.classList.toggle("mood-night", mood === "night");
  }

  setMode(mode: NavMode) {
    this.modeBtns.forEach((b, k) => b.classList.toggle("active", k === mode));
    this.walkHint.hidden = mode !== "walk";
  }

  showCard(place: CampusPlace) {
    this.card.innerHTML = `
      ${
        place.photo
          ? `<div class="place-card-media"><img src="${place.photo}" alt="${place.title}" /><button class="place-card-close" type="button" aria-label="关闭">×</button></div>`
          : ""
      }
      <div class="place-card-body">
        <span class="place-card-tag">${place.category} · ${place.tag}</span>
        <h3>${place.title}</h3>
        ${place.note ? `<p>${place.note}</p>` : ""}
      </div>
    `;
    const closeBtn = this.card.querySelector(".place-card-close");
    if (closeBtn) closeBtn.addEventListener("click", () => this.hideCard());
    this.card.hidden = false;
  }

  hideCard() {
    this.card.hidden = true;
  }
}
