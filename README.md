# LCCzero

[Open the demonstration](https://lcczero.onrender.com) · [Calculation method](docs/methodology.md) · [Numerical checks](docs/validation.md) · [Example inputs](docs/example-data.md)

LCCzero estimates the financial life-cycle cost of a building in base-year euros. It adapts the CRAVEzero spreadsheet to compare design alternatives over a chosen study period. This repository hosts a demonstration pending institutional publication and licensing decisions.

## Try the calculator

Open **Projects** to explore three offers for one synthetic apartment building. The shared example is read-only. Choose **New project** to enter your own assumptions.

Projects are stored in the database. Guest access depends on the session cookie. Signing out, clearing cookies or losing the session can leave you without access. Export your work before leaving. Use illustrative figures and avoid confidential or personal information. Resetting a session does not delete database records.

1. Enter the treated floor area, design fees, site management and any non-construction costs or receipts.
2. Set the study period, nominal interest and inflation. Enter energy demand, tariffs, real price changes and PV credits.
3. Enter construction costs including equipment. Register service components for upkeep and renewals.
4. Review the results and export PDF, XLSX, CSV or JSON. **Advanced** includes the formula audit and sensitivity screening.

## Run locally

Use Node.js 24 LTS, npm 10 or later and PostgreSQL 16. Docker Compose can supply PostgreSQL. No original workbook, archive or external font request is required for the calculation.

```sh
git clone https://github.com/fedegar87/lcc-calculator.git
cd lcc-calculator
npm ci
cp .env.example .env
docker compose up -d
npm run db:generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

In PowerShell use `Copy-Item .env.example .env` when creating a new environment file. Leave any existing configuration intact. Open [localhost:3000](http://localhost:3000). Set `BETTER_AUTH_URL` to the actual origin if you change the port. The seed only provisions the synthetic project and can be repeated. The project list also provisions it on first use.

## Verify and deploy

Run `npm run typecheck`, `npm run lint` and `npm run test:run`. To include the PostgreSQL authorization test, set `LCC_TEST_DATABASE_URL` to a separate disposable database with all migrations applied. The CI workflow creates its own database.

Before a production build, replace the development secret with a random value using `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep it outside version control. Run `npm run build` or build the supplied Dockerfile. The container applies pending migrations at startup and starts the standalone server. It does not reset or reseed the database.

Render uses `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`. Keep the existing secret stable across deployments. The configured callback origin must match the service URL. Check `/api/health` for the engine version and, on Render, the commit prefix. Confirm database access by opening the example and exporting a result.

## Research background

Federico Garzia, [Eurac Research](https://www.eurac.edu/en/people/federico-garzia). The [CRAVEzero project](https://cordis.europa.eu/project/id/741223) received funding from the European Union’s Horizon 2020 research and innovation programme under Grant Agreement No. 741223. The [2019 spreadsheet paper](https://doi.org/10.1088/1755-1315/323/1/012004) and the [2021 sensitivity study](https://doi.org/10.1016/j.scs.2021.103139) describe the research background.
