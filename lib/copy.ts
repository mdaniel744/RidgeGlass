import type { Content, Settings } from "./model";
import { money } from "./model";
export const content: Content[] = [
  {
    slug: "thermal-or-night-vision",
    title: "Thermal imaging and digital night vision",
    body: "Thermal cameras form an image from differences in emitted infrared energy. A warm animal can stand out against a cool shoreline. Identifying the species also takes detail and context.\n\nDigital night vision uses reflected light. Look for the device type first, then check which resolution describes the sensor and which describes the display.",
    links: ["RG-HIKMICRO-LYNX-LH19-3-0", "RG-HIKMICRO-LYNX-LH25-3-0"],
    kind: "guide",
  },
  {
    slug: "field-of-view",
    title: "Reading field of view at 100 metres",
    body: "A horizontal field of view describes the width of the scene seen through an optic. When comparing two width measurements, check that both refer to the same distance and starting magnification.\n\nSome manufacturers give an angle in degrees. For the same angle, doubling the distance doubles the width of the scene. Ask for the exact model specification if the field of view is missing.",
    links: ["RG-HIKMICRO-HABROK-4K-HE25L", "RG-HIKMICRO-HABROK-4K-HQ35L"],
    kind: "guide",
  },
  {
    slug: "model-and-generation",
    title: "Finding a model within a product series",
    body: "Start with the brand on the label. In the series directory, choose the device type and match the series name and generation. For example, HIKMICRO lists several LYNX 3.0 models.\n\nKeep the complete code including any suffix. A serial number identifies your individual unit and should stay private.",
    links: ["RG-HIKMICRO-LYNX-LE10-3-0", "RG-HIKMICRO-LYNX-LH15-3-0"],
    kind: "guide",
  },
  {
    slug: "marine-cameras",
    title: "Checking the details of a marine camera",
    body: "Start with the full model name. When reviewing a fixed camera, check that the installation space, power supply and display interface match the manufacturer’s requirements.\n\nEnclosure ratings describe specific test conditions. Ask for the installation manual and confirm which cables and mounting parts are included with your exact variant.",
    links: ["RG-FLIR-M232", "RG-FLIR-M332"],
    kind: "guide",
  },
  ...Object.entries({
    shipping: [
      "Shipping & delivery",
      "US addresses only. Estimates count weekdays from the next business day and exclude holiday adjustments. No postage is purchased.",
    ],
    returns: [
      "Returns & refunds",
      "Open your order, request a return and wait for a simulated refund. Eligible goods must include their original components. Unshipped orders can be cancelled directly.",
    ],
    warranty: [
      "Warranty",
      "Warranty terms have not been verified for these catalog models. Check the manufacturer’s terms for the exact variant and destination.",
    ],
    care: [
      "Product care",
      "Remove loose dust with a hand blower. Store dry with the caps on. Check the manufacturer’s coating instructions before applying any liquid. Do not assume a daylight lens kit is suitable for a thermal lens.",
    ],
    support: [
      "Owner support",
      "Find your brand and series, then select the exact model. Contact support for any missing specifications.",
    ],
    privacy: [
      "Privacy",
      "This private demo keeps sessions in an HTTP-only cookie and stores carts, saved items, orders and inquiries in a local database. Use fictional details. No payment information is collected. The local operator controls deletion of this test database.",
    ],
    terms: [
      "Demo terms",
      "This is a private demonstration. Model names and reference prices come from a catalog snapshot. Stock, delivery, tax and policies are simulated. Placing an order creates a test record only. There is no charge, shipment or binding sale.",
    ],
  }).map(([slug, [title, body]]) => ({
    slug,
    title,
    body,
    links: [] as string[],
    kind: "policy" as const,
  })),
];
export const terms = (s: Settings) =>
  "Standard delivery takes 3–5 business days and costs " +
  money(s.standardCents, s.currency || "USD") +
  " below " +
  money(s.standardFreeFromCents, s.currency || "USD") +
  ". It is free at or above that amount after discounts. Express takes 1–2 business days for " +
  money(s.expressCents, s.currency || "USD") +
  ". Delivery is charged once per order. Demo tax is " +
  s.demoTaxBps / 100 +
  "% of discounted merchandise. Eligible returns are accepted within " +
  s.standardReturnDays +
  " days.";
