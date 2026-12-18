# NEON BREACH // Cyberpunk Action Roguelite

Un juego web **roguelite de acción top-down / dungeon crawler** estilo *Hades* y *The Binding of Isaac* con estética **Neón Cyberpunk**, construido con **HTML5 Canvas 2D + ES Modules JS nativos + Web Audio API procedural** (cero dependencias externas).

## Características

- **Generación procedural de sectores y salas**: salas de combate con oleadas, pilares de cobertura, barriles de plasma explosivos, Terminales de Cyber-Mods, Mercado Negro (Tienda) y Cámaras de Jefe con minimapa interactivo.
- **3 armas iniciales seleccionables**: *Pulse Carbine*, *Rail Scatter* y *Arc Lance*.
- **Combate ágil a 60 FPS**: Dash multicarga con invulnerabilidad y *afterimages*, Pulso EMP que elimina proyectiles enemigos, *hitstop*, *screen shake* por trauma e *input buffering*.
- **18 Cyber-Mods con sinergias**: multidisparo, rebotes, perforación, arco voltaico, balas criogénicas, sierras orbitales, micro-misiles guiados, minas fantasma, detonación al eliminar y más.
- **6 arquetipos de enemigos y 3 Jefes multifase** + **Modo Infinito** tras completar el Sector 03.
- **Meta-progresión persistente** en `localStorage` con 6 implantes permanentes desbloqueables.
- **Audio sintetizado en tiempo real** mediante Web Audio API.

## Cómo ejecutarlo localmente

Desde la raíz del repositorio:

```bash
python -m http.server 8090
```

Luego abre `http://localhost:8090` en tu navegador.

## Controles

| Acción | Tecla / Ratón |
| :--- | :--- |
| Moverse | `W A S D` o flechas |
| Apuntar y disparar | Ratón + `Clic izquierdo` |
| Dash cibernético (invulnerable) | `Espacio` o `Shift` |
| Pulso EMP | `Clic derecho` o `Q` |
| Interactuar (Terminal / Tienda / Portal) | `E` |
| Pausa / Silenciar audio | `ESC` o `P` / `M` |
