# Landing de DM2GO

Página comercial de DM2GO: un camión y una carga, de vacío a cobrado, que avanza con el scroll. Es una propuesta y todavía no está en producción (`index.html` lleva `noindex`).

## Verla en tu computadora

Es un sitio estático, sin instalación ni compilación. Necesita un servidor local porque usa módulos de JavaScript:

```bash
python3 -m http.server 8797 --bind 127.0.0.1
```

Después abre http://localhost:8797/

## Qué hay en cada archivo

- `index.html`: textos y secciones.
- `css/site.css`: estilos.
- `js/scroll.js`: un gesto de scroll lleva a la siguiente escena.
- `js/scenes.js`, `js/world.js` y `js/later.js`: las fotos y el movimiento de la cámara (WebGL2).
- `js/desk.js`: tarifa, documento, etiquetas, tarjetas, precios y preguntas.
- `js/track.js`: eventos de conversión en `dataLayer`; no envía nada por sí solo.

## Pendiente antes de publicar

- Los enlaces de términos, privacidad y cookies llevan a la portada de dm2gonow.com.
- Confirmar los precios.
- Quitar `noindex`.
- Probar en un teléfono real y en Safari.

## Fotos

Todas están editadas. El crédito visible en la página es obligatorio por la licencia [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

- [Rest Area, Washington, USA (19153934089)](https://commons.wikimedia.org/wiki/File:Rest_Area,_Washington,_USA_(19153934089).jpg), Janusz Sobolewski, CC BY 2.0
- [Volvo 780 (27822603303)](https://commons.wikimedia.org/wiki/File:Volvo_780_(27822603303).jpg), Janusz Sobolewski, CC BY 2.0
- [On Volvo 860 Globetrotter - Banff Park](https://commons.wikimedia.org/wiki/File:On_Volvo_860_Globetrotter_-_Banff_Park.jpg), Janusz Sobolewski, CC BY 2.0
- [Storm at Grand Island, Nebraska (48383713462)](https://commons.wikimedia.org/wiki/File:Storm_at_Grand_Island,_Nebraska_(48383713462).jpg), Janusz Sobolewski, CC BY 2.0
- [Truck stop - Ontario Highway 401](https://commons.wikimedia.org/wiki/File:Truck_stop_-_Ontario_Highway_401.jpg), Janusz Sobolewski, CC BY 2.0
- [Tehachapi, CA (24798499915)](https://commons.wikimedia.org/wiki/File:Tehachapi,_CA_(24798499915).jpg), Janusz Sobolewski, CC BY 2.0

Las del muelle y del almacén son de [Burst](https://www.shopify.com/stock-photos).
