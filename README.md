# VHS://MENU.EXE

Věrný statický port dodaného Remix/React template. Zachovává původní kompozici obrazovky, terminálovou typografii VT323, tři fosforové režimy a CRT efekty. Původní externí `actions` API je nahrazené lokálním ukládáním v prohlížeči.

## Technologie

- Vite 8 + React 19 + TypeScript
- SCSS bez Tailwindu
- GitHub Actions → GitHub Pages
- Bez Remix serveru, backendu, API rout nebo databáze

## Lokální spuštění

Požadavky: Node.js 22.12+ a npm 10+.

```bash
npm install
npm run dev
```

## Kontrola a produkční build

```bash
npm run typecheck
npm run build
npm run preview
```

Produkční soubory vzniknou ve složce `dist/`.

## GitHub Pages

1. Nahraj obsah repozitáře na větev `main`.
2. V GitHubu otevři **Settings → Pages**.
3. V části **Build and deployment → Source** nastav **GitHub Actions**.
4. Push do `main` automaticky spustí `.github/workflows/deploy.yml`. Workflow lze spustit také ručně.

Vite v GitHub Actions čte `GITHUB_REPOSITORY` a automaticky nastaví `base` na `/<název-repozitáře>/`. Pro uživatelskou/organizační Pages stránku nebo vlastní doménu použije `/`. Cestu lze přepsat proměnnou `VITE_BASE_PATH`.

## Chování aplikace

### Obrazovka a ovládání

- ZELENÝ / ORANŽOVÝ / BÍLÝ – přepnutí barvy fosforu.
- `↑` / `↓` – pohyb v aktuálním menu; při aktivním příkazovém řádku procházení historie.
- `Enter` – otevření nebo změna vybrané položky.
- `Esc` nebo `Home` – návrat do hlavního menu.
- `1` až `5` – výběr položky hlavního menu; v podmenu výběr odpovídající položky.

### Funkční části menu

- **SET UP VCR** – Auto Play, Auto Rewind, Repeat Play, Tape Length a Counter Display.
- **SET UP FEATURE** – Blue Back, OSD Display, Auto Power Off, Child Lock a Demo Mode.
- **SET CLOCK** – zobrazení hodin, 12/24hodinový formát a nastavení času/data přes terminál.
- **SET UP CHANNEL** – zdroj ANTENNA/CABLE, demonstrační automatické ladění a osm paměťových pozic.
- **IDIOMA/LANGUE** – přepnutí rozhraní mezi angličtinou a češtinou.

Nastavení se ukládají do `localStorage`. Zůstávají zachována po obnovení stránky na stejném zařízení a ve stejném prohlížeči.

### Příkazy terminálu

| Příkaz | Funkce |
|---|---|
| `HELP`, `?`, `POMOC` | Nápověda |
| `MENU`, `HOME`, `BACK`, `0` | Hlavní menu |
| `VCR`, `FEATURE`, `CLOCK`, `CHANNEL`, `LANGUAGE` | Přímé otevření sekce |
| `COLOR GREEN`, `COLOR ORANGE`, `COLOR WHITE` | Barva fosforu |
| `TIME HH:MM` | Nastavení času |
| `DATE YYYY-MM-DD` | Nastavení data |
| `TIME FORMAT 12H` / `TIME FORMAT 24H` | Formát času |
| `LANG ENGLISH` / `LANG CZECH` | Jazyk rozhraní |
| `CLOCK RESET` | Obnovení systémového času |
| `PLAY`, `STOP`, `PAUSE`, `REWIND`, `FF` | Simulace transportu kazety |
| `EJECT`, `INSERT` | Vysunutí/vložení virtuální kazety |
| `STATUS` | Stav systému |
| `CLEAR`, `CLS` | Vymazání výpisu |

Automatické ladění i transport kazety jsou lokální simulace uživatelského rozhraní – aplikace neovládá fyzický videorekordér ani televizní tuner.

## Poznámka k offline režimu

Původní template ukládal barvu displeje přes externí `actions` API, které v dodaném archivu nebylo. Port používá `localStorage`; při jeho zablokování aplikace funguje dál pouze v aktuální relaci.
