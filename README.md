# UMBRAL 70 — Prototipo Roguelite Psiónico Postapocalíptico (Estilo Hades)

Prototipo jugable de acción top-down roguelite inspirado en el look & feel de **Hades**, ambientado en un futuro en ruinas tras **El Silencio**. Controlas a **Kael Vance (19 años)** mientras despierta progresivamente hasta el **70% de su potencial mental**, combinando magia psiónica, bendiciones *Sinapsis* y sellos permanentes en **El Santuario**.

Consulta la narrativa completa y el diseño en [docs/UMBRAL_70_BIBLIA.md](docs/UMBRAL_70_BIBLIA.md).

## Características principales
- **Protagonista con retrato ilustrado estilo Hades** (`assets/kael_portrait.jpg`) y sprite animado con capa rasgada, ojos brillantes y auras evolutivas.
- **Medidor de Potencial Mental (`15% → 70%`)**: escala durante cada incursión otorgando hitos de poder, auras visuales y diálogos en `30%`, `50%` y `70%` (*Estado Ascendido*).
- **3 Disciplinas Mágicas**: *Filo Astral* (tajo creciente melee que corta proyectiles enemigos + onda), *Lluvia Gravitatoria* y *Lanza Sináptica*.
- **17 Bendiciones Sinapsis**, **Paso Astral** (Dash con i-frames) y **Colapso Psíquico** (onda gravitacional).
- **3 Sectores en ruinas con paletas y braseros propios** + **3 Jefes con historia** (*Vex-04*, *Lira* y *Arconte Solis*) + **Brecha Astral (Modo Infinito)**.
- **Diálogos dinámicos estilo Hades** en Santuario, sectores, hitos mentales y jefes.

## Cómo ejecutarlo localmente
```bash
python -m http.server 8090
```
Abre `http://localhost:8090` en tu navegador.
