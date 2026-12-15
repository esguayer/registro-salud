# Mi presión y glucosa

Registro personal de presión arterial (sistólica, diastólica, pulso) y glucosa (mg/dL, con momento: ayunas, antes de comer, después de desayunar, comer o cenar, antes de dormir). Es una PWA: se instala en el celular y en la PC desde GitHub Pages.

- Historial con clasificación orientativa (guías AHA para presión y ADA para glucosa), promedios y gráfica de 7, 30, 90 días o todo.
- Editar y borrar mediciones.
- **Datos** en una Hoja de cálculo de Google tuya (hoja *Mediciones*), mediante un backend de Google Apps Script protegido con clave.

## Configuración (unos 10 minutos, una sola vez)

1. Crea una Hoja de cálculo de Google y abre **Extensiones → Apps Script**.
2. Pega el contenido de `google/Codigo.gs`. Si no vives en el centro de México, cambia `ZONA`.
3. **Implementar → Nueva implementación → Aplicación web**: ejecutar como *yo*, acceso *cualquier usuario*. Autoriza los permisos.
4. Recarga la hoja y usa el menú **Registro de salud → Crear o cambiar la clave** (mínimo 8 caracteres).
5. Copia la URL de la aplicación web (termina en `/exec`) en `config.js` como `API_URL`, sube `VERSION` en `sw.js` y publica en GitHub Pages.

## Instalar

- **Celular:** abre la página de GitHub Pages en Chrome (Android) o Safari (iPhone) → *Agregar a pantalla de inicio* / *Instalar app*.
- **PC:** abre la página en Chrome o Edge → icono *Instalar* en la barra de direcciones.

## Seguridad

La clave nunca se guarda: solo un hash con sal (SHA-256 ×100). Tras 20 intentos fallidos en 10 minutos cada intento tarda 2 s más. La clave queda recordada en el dispositivo hasta que pulses **Salir**. Las notas que empiezan con `=`, `+`, `-` o `@` se guardan como texto.

La clasificación es orientativa y no sustituye la opinión médica.

## Probar en local

`python -m http.server 8080` y abre http://localhost:8080
