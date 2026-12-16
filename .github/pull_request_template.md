## Summary

Describe the user-visible change and why it is needed.

## Validation

- [ ] `npm run check`
- [ ] `npm run test:ui` for interface changes
- [ ] `npm run build:app && npm run test:package` for native or packaging changes

## Risk review

- [ ] Existing widget settings and layouts remain compatible or include a migration.
- [ ] New network requests, permissions, data collection, and persistence are documented.
- [ ] Relevant widget sizes and `wide`, `compact`, and `mobile` layouts were checked.
