# Paused extension

`peloa-tryon` lives here instead of `extensions/` only because
`shopify app dev` stops and asks for the development store's storefront
password whenever a theme app extension is present, which blocked the whole
dev server from starting.

To bring it back, once the storefront password is to hand:

    mv _extensions-paused/peloa-tryon extensions/peloa-tryon

Then run `npm run dev` and enter the password when asked. The CLI caches it,
so it is a one-time step.

Nothing in the extension changed; this is purely where the folder sits.
