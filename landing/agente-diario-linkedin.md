# Agente diario: números de LinkedIn para la landing

Tarea programada para la app de Claude de escritorio, con Claude en Chrome.
Corre todos los días a las 8:00 (hora de Argentina) en tu computadora.

## Requisitos

- La computadora prendida a las 8:00 y la app de Claude abierta.
- Chrome con tu sesión de LinkedIn iniciada y la extensión de Claude activa.
- En esa app, el conector de Artifacts habilitado (para escribir en la landing).

## Cómo crearla

1. En la app de Claude de escritorio, abrí Tareas programadas y creá una nueva.
2. Frecuencia: todos los días, 8:00.
3. Pegá el prompt de abajo, tal cual.

## Prompt

```
Actualizá los números de LinkedIn de la landing de Voz Ejecutiva. Solo leer: en LinkedIn no hagas clic en nada que publique, reaccione, comente, siga o mande mensajes.

1. En Chrome abrí https://www.linkedin.com/analytics/creator/content/ y elegí el período "Últimos 365 días". Anotá las impresiones totales y las interacciones (engagements) totales.
2. Abrí https://www.linkedin.com/analytics/creator/audience/ y anotá el total de seguidores.
3. Leé el documento actual con la herramienta ArtifactData: action "get", url https://claude.ai/artifact/8M3Kbhtj1UmJbpuc1HcEdY, collection "stats", doc_id "linkedin". Guardá su "version".
4. Control: si algún número nuevo es más de 10% menor que el guardado, o más del doble, no actualices nada y avisame qué viste.
5. Si pasa el control, actualizá con ArtifactData: action "update", misma url, collection "stats", doc_id "linkedin", if_version = la version del paso 3, data = {"impresiones": <número entero>, "interacciones": <número entero>, "seguidores": <número entero>, "actualizado": "<fecha de hoy AAAA-MM-DD>"}. No toques "crecimiento_seguidores_pct".
6. Si LinkedIn pide iniciar sesión, muestra un captcha o una verificación, pará y avisame. No intentes resolverlo.
7. Al terminar, dame una línea: impresiones, interacciones y seguidores de hoy, y si se actualizó la landing.
```

## Qué actualiza

| Campo | En la landing |
| --- | --- |
| impresiones | "+560 mil impresiones en el último año" (redondeado a miles) |
| interacciones | "+10.000 interacciones en mis posts" |
| seguidores | "hoy somos 19.400" |
| actualizado | "Datos de LinkedIn Analytics, actualizados el dd/mm/aaaa" |
| crecimiento_seguidores_pct | "+73%": se cambia a mano hasta definir el período |

Los posts del año (165) son fijos en la página.
