# Ridgeglass catalog checks

The source snapshot dated 17 December 2026 contains 169 distinct source URLs, 165 model pages, 55 series, nine categories and six brands.

| Brand | Models | Source listings |
| --- | ---: | ---: |
| FLIR | 12 | 12 |
| HIKMICRO | 38 | 38 |
| LIEMKE | 6 | 6 |
| Nocpix | 33 | 33 |
| Pulsar | 26 | 30 |
| ThermTec | 50 | 50 |

## Automated checks

Run the following from the source installation with development dependencies available. Build before starting the browser checks. The browser checks use temporary databases on loopback ports 4553 and 4556, and exercise the image fallback with network retrieval disabled. Set CHROME_PATH if necessary.

- npm.cmd test checks source URL coverage, navigation targets, series isolation, missing and conflicting prices, database migration, order state, currency and export restrictions.
- npm.cmd run typecheck and npm.cmd run lint check TypeScript and source quality.
- npm.cmd run build compiles the application.
- npm.cmd run test:browser checks all product, brand, category and series routes. It also exercises search, comparison, filter history, saved items, admin edits, guest checkout, decline, retry and order lookup.
- npm.cmd run test:navigation checks desktop menus, keyboard navigation, responsive layout, mobile navigation and series lookup across brands. Set NAV_PORTABLE=1 to use the bundled preview.

These tests cover the private storefront and its cached or fallback media paths. They do not validate external image availability, stock, photo rights, current prices, local selling permissions or supplier specifications.
