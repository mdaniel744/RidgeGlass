# Ridgeglass Optics

Private Next.js storefront with SQLite. The 17 December 2026 Jagdsaison24 catalog snapshot contains 169 source listings on 165 model pages. Browse six brands, nine categories or 55 brand-specific series. All amounts in the imported catalog use euros. Stock, tax, delivery, checkout and returns are local simulations. Use fictional contact details.

## Run a Git checkout

Use Node.js 24 and npm 11. From the repository root run the following commands.

```sh
npm ci --include=dev
npm run build
npm start
```

Open [the local storefront](http://127.0.0.1:4537). The first request initializes the local SQLite database. On Windows you can use Start-Ridgeglass.cmd after building to open a free port starting at 4538. Rebuild after pulling new source changes. The prebuilt Windows preview, test output, local accounts and private product photos are excluded from Git.

## Open the packaged Windows preview

Extract the whole ZIP into a short writable folder. Windows x64 and Node.js 24 or newer are required. The Windows launcher starts the packaged catalog directly and leaves any older server on port 4537 alone. No package installation is needed for the included preview. Double-click **Start-Ridgeglass.cmd** in the extracted Ridgeglass folder. It checks for a free port beginning at 4538, prints the address, verifies the series directory and opens the default browser. Leave the terminal open while shopping. Press Ctrl+C to stop, then double-click the same file to restart.

Opening the launcher again reuses a healthy preview. If a browser window does not open, use the address printed in the launcher or double-click .runtime/preview.url. The latest launch messages are appended to .runtime/startup.log. Keep the launcher in the same folder as scripts and preview.

PowerShell from the directory containing this README works as well.

```powershell
node.exe --version
.\Start-Ridgeglass.cmd
```

Default address [http://127.0.0.1:4538](http://127.0.0.1:4538). If this port was occupied, use the address the launcher printed. Try the links below with the same host and port.

- [All products](http://127.0.0.1:4538/shop)
- [Series directory](http://127.0.0.1:4538/series)
- [HIKMICRO collection](http://127.0.0.1:4538/brands/hikmicro)
- [LYNX 3.0 series](http://127.0.0.1:4538/series/hikmicro-lynx-3-0)
- [Model comparison](http://127.0.0.1:4538/compare?models=RG-HIKMICRO-LYNX-LH19-3-0,RG-HIKMICRO-LYNX-LH25-3-0)
- [Checkout](http://127.0.0.1:4538/checkout) after adding items
- [Administration](http://127.0.0.1:4538/admin)

## Private administrator

From the extracted Ridgeglass folder, open a second PowerShell window. Choose a unique local email identifier. A random password is shown once. Keep it private. No email verification service is contacted. The script never upgrades an existing account.

```powershell
node.exe .\preview\admin.cjs admin manager@example.invalid
```

Open /admin and use the generated credentials. The project includes no shared password or database. To create an administrator from source after installation, use the command below instead with a fresh address.

```powershell
npm.cmd run admin -- manager@example.invalid
```


## Upgrading an existing preview

Stop the old server with Ctrl+C before restarting. Keep the existing .runtime folder in the project root and make a backup while the server is stopped. A fresh extraction uses its own database by default. To reuse an earlier installation, set RIDGE_DB to the absolute location of its local.sqlite file in PowerShell before launching. Keep only one installation running against a given database.

On first launch the transactional upgrade archives the example catalog, its compatibility records and the previous settings. It removes retired model references from active carts and saved lists. Historical orders, account records and inquiries are preserved. A catalog-v2 marker prevents repeat migrations. Future seed runs keep edits to existing product records. The package contains no user database, sessions or passwords.

## Catalog and media

The source is data/catalog.json. Each model stores the brand, category, family, model, SKU and source references. Each reference includes a product URL, list page, source flags, capture date and a nullable price in cents. Prices and specifications are snapshots. They can change and require review before commercial use.

Four Pulsar model names appeared twice with distinct prices. The product pages show the two references together and require an inquiry. Nocpix ACE H50 and ThermTec Hunt 635L have no listed price. The 159 remaining models have simulated offers to exercise the cart. Quantities are test data. There are no live payments, messages, shipments or feed submissions.

The image manifest is data/media.json. A Git checkout loads all product photos from the listed host as needed. The private Windows package also includes 12 local FLIR images. The server validates the file type, stores successful downloads under its local .runtime/catalog-images folder and uses a labeled category illustration when unavailable. Set RIDGE_OFFLINE=1 for a cache-only preview. Check media permissions, exact model variants and specifications before any use beyond private review.

## Development

For development use npm.cmd run dev. Use a separate test database for experiments. Local administrators can review products, snapshots and inventory changes. The inventory CSV header is offer,priceCents,stock. Test orders keep a copy of the terms and currency at checkout.

## Verification

See VERIFICATION.md for the catalog checks. The public launch check intentionally reports private pages and unverified imported records. Keep PUBLIC_SEO disabled during review.
