# commerza-admin-panel

React port of `MLM_Adminpanel` (adminbackend.clusteroffer.com). Data comes from `commerza-web-api` under `/admin/...`.

    npm install
    npm run dev      # http://localhost:3002, proxies /admin/ to http://localhost:3001 (override with API_TARGET)

Sign in at `/aminlogin?tempurl=<encrypted employee id>`. Menu and page access come from the login response.

- `src/pages/reports.tsx`: list pages, one entry per page (filters, columns, totals)
- `src/components/ReportPage.tsx`: shared filter bar, table, pager, Excel export
- `public/Design`: original stylesheets, unchanged
- Menu pages without a screen yet show "This page has not been converted to React yet."
- `apexcharts` is pinned to 3.8.2, the version the C# app ships; newer versions draw the dashboard charts smaller.
