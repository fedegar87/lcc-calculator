# Registro verifiche aperte e backlog v2.0

Questo documento raccoglie in un unico punto le attività residue dopo il consolidamento di **LCCzero 1.1.0** (dicembre 2026), separando:
1. verifiche operative post-rilascio dell'applicazione;
2. verifiche sui dati primari dei workbook Excel **CRAVEzero** emerse dalla revisione indipendente del 3 dicembre 2026;
3. backlog tecnico, estensioni normative e decisioni di prodotto per **v2.0**.

Fonti di riferimento nel repository:
- [Metodo pubblicato e collaudo 1.1](metodo-e-verifica-LCC.md)
- [Nota di validazione LCCzero 1.1](../Revisione_LCC/Nota_di_validazione_LCCzero_1.1.pdf)
- [Revisione indipendente dei modelli LCC](../Revisione_LCC/Revisione_indipendente_LCC.pdf)
- [Metodi di calcolo LCC](../Revisione_LCC/Metodi_di_calcolo_LCC.pdf)
- [Specifica Sensitivity Analysis](methodology/sensitivity-analysis-spec.md)
- [Modernizzazione metodologica e visuale](methodology/lcc-methodology-and-visualization.md)

---

## 1. Stato del rilascio `1.1.0` e verifiche operative residue

### Completato nella `1.1.0`
- Motore `ENGINE_VERSION = "1.1.0"` con sconto reale (Fisher) della manutenzione a prezzi costanti, rinnovi strettamente prima dell'orizzonte `T`, credito residuo coerente con l'ultima installazione effettiva e payback basato sui flussi annui operativi.
- Export PDF e XLSX riattivati lato server con rendering grafico SVG -> PNG via `sharp` (rimosso il blocco Recharts RSC) e inclusione dello scope di calcolo negli export.
- Suite automatica (238 test su 23 file), verifica TypeScript, ESLint e build Next.js superati.

### Da verificare in ambiente reale / operativo
- [ ] **Deploy e database di produzione (Render / PostgreSQL)**: il collaudo del 3 dicembre è stato eseguito in locale su PGlite; dopo il deploy della `1.1.0`, verificare `GET /api/health`, creazione sessione anonima, calcolo varianti ed export PDF/XLSX sull'istanza live.
- [ ] **Progetti storici salvati con motore `1.0.0`**: verificare che eventuali progetti persistenti esistenti abbiano la crescita prezzi energetici (`annualIncrease`) inserita in termini **reali** (al netto dell'inflazione generale) e rigenerare gli snapshot se necessario.
- [ ] **Allineamento remote GitLab (`origin`)**: il remote `github` (`fedegar87/lcc-calculator`) è il repository attivo aggiornato alla `1.1.0`; `origin` (`gitlab.inf.unibz.it`) è fermo all'`Initial commit`. Decidere se dismetterlo o sincronizzarlo.

---

## 2. Verifiche aperte sui workbook e casi studio CRAVEzero

I rilievi seguenti riguardano i **file Excel storici CRAVEzero e le schede Word associate** (non il motore software `1.1.0`, già corretto). Vanno risolti prima di utilizzare i relativi numeri in pubblicazioni o aggiornare i seed dimostrativi.

> **Nota metodologica:** gli impatti economici indicati isolano una singola rettifica a parità di ogni altra ipotesi e non vanno sommati meccanicamente senza verificare le interazioni tra rinnovi, residui e tariffe. L'archivio grezzo `Revisione_LCC/Allegato_tecnico_LCC.zip` (tabelle TSV cella per cella) è conservato in locale ed escluso da Git tramite `.gitignore`.

| Priorità | Caso | Rilievo verificato | Impatto isolato | Azione / fonte necessaria | Stato |
|---|---|---|---|---|---|
| **P0** | **F04 · GreenHome** | `Energy Cost!D6` importa `1.722.624 kWh/anno` (`PER!S61`) mentre la scheda Word dichiara `79.727 kWh/anno` RES; rapporto `€/m²` incoerente (`1.069` vs `1.249,64 €/m²`) | **~ +7,60 M€** su LCC | Recuperare il bilancio PHPP originario (unità, confine impianto, autoconsumo vs esportazione) e verificare la tariffa di ritiro | [ ] Aperto |
| **P1** | **F13 · Väla Gård** | `Results!B108` include solo il progetto preliminare (`B103`) e una cella vuota (`B101`) al posto del progetto completo (`B102`) e del cantiere (`B106`); residua differenza di `33.922 €` rispetto alla scheda Word; serie energia statica in `Results` | **+502.030 €** su LCC | Riconciliare `WLCC!S68/X68` con `Results!B108`, verificare lo scarto residuo rispetto alla scheda Word e ricollegare le serie energetiche | [ ] Aperto |
| **P1** | **F03 · NH Tirol / Lodenareal** | Cantiere contato sia nel LCC sia nel WLCC; `B77` (`44.959 m²`, 6 edifici) vs `B65` (`7.493 m²`, singolo edificio); 2 errori formula in `Additional charts!C56:C57`; manutenzione `E958` senza aliquota/vita | **−634.106 €** su WLCC | Applicare `WLCC = B108 + B97`, uniformare il confine 6 edifici per `€/m²`, correggere `C56:C57` e verificare i dati manutentivi di `E958` | [ ] Aperto |
| **P1** | **F01 · Aspern** | 14 righe manutenzione FV (`971–977`, `979–985`) leggono righe di altri componenti e anno vuoto; 12 formule KPI in `Results` puntano al PHPP di Solallen (`B89` errato) | **+136.823 €** su LCC | Ripristinare i riferimenti sulle 560 celle FV e scollegare i KPI dal PHPP di Solallen (senza toccare `Energy Cost!E6`) | [ ] Aperto |
| **P1** | **F11 · Bellinzaghi B** | `Results!BS2:BS3` sommano anche la colonna `AD` (anno 0 -> 41 annualità); produzione FV identica al corpo A (`4.055,23 kWh/anno`) | **−34.144 €** su LCC | Allineare la somma energetica agli anni `1–40` come corpo A e verificare sulle schede impianto l'equivalenza FV A/B | [ ] Aperto |
| **P2** | **F05 · Les Héliades** | `PER!T34` conteggiata due volte tra freddo (`C3`) e domestico/ausiliari (`C6`); manodopera `B118 = 0` rispetto a `895.058 €` in `F07` | **−11.610 €** (doppia lettura) | Verificare intestazione PHPP di `PER!T34` e riscontro contrattuale su superficie (`4.646` vs `5.713 m²`) e manodopera | [ ] Aperto |
| **P2** | **F02 · IR Schertler** | `Results!B96` (WLCC) vuota; subtotale ventilazione `AB930` salta `Z931` (`271.465 €`) e mancano aliquota/vita in `Maintenance!F931/H931`; `20.610 €` "other" in colonna F da chiarire | Riconciliazione WLCC (`12,87 M€`) e manutenzione | Verificare coefficiente/vita ventilazione, natura della voce "other" e compilare `B96` | [ ] Aperto |
| **P2** | **F06 · Résidence Alizari** | Costruzione Excel `2,46 M€` vs scheda Word `3,19 M€`; manodopera `0 €`; `Project Information!E44` punta a file esterno; area PHPP `2.189,5 m²` vs netta `2.825,2 m²` | Scarto documentale `~687 k€` | Recuperare il computo originario per riconciliare materiali/manodopera e superficie di riferimento | [ ] Aperto |
| **P2** | **Tutti i 12 casi** | Omissione della seconda sostituzione (`t = 2L < 40`) nei workbook Excel; `Results!B70` (volume m³) punta a `E30` (area m²); 11 schede Word su 12 divergono dal file Excel; `F14 Solallen` ha 85 formule grafico verso file esterno | Variabile per edificio | Se si riusano i workbook Excel per confronto, applicare la checklist di pag. 17 di `Revisione_indipendente_LCC.pdf` e congelare versione + denominatore `m²` | [ ] Aperto |

---

## 3. Backlog tecnico e roadmap `v2.0`

### 3.1 Profili metodologici ed estensioni normative (EPBD 2025 & Level(s))
- [ ] **Implementazione comportamentale di `EPBD_2025_DRAFT` e `LEVELS_50Y`**: oggi questi profili in `src/engine/method-profiles.ts` sono solo metadati (il motore usa sempre le convenzioni del profilo predefinito).
- [ ] **Prospettiva macroeconomica Reg. (UE) 2025/2273** (ciclo cost-optimal 2028): rimozione trasferimenti fiscali/incentivi, tasso macroeconomico 3% reale, monetizzazione delle esternalità operative (GHG, PM2,5, NOx), orizzonti minimi 30 anni (residenziale/pubblico) e 20 anni (non residenziale).
- [ ] **Fine vita e metrica Level(s) 6.1**: supporto opzionale per demolizione/smaltimento (`D_t`), orizzonte 50 anni e reporting `€/m² utile/anno` + annualità equivalente.
- [ ] **Gating Sensitivity per profilo (`TODO(SA-1 UI)`)**: in `src/server/trpc/routers/sensitivity.ts` (riga 148), quando la dashboard esporrà il selettore `methodProfile`, vincolare `runDSA` / `runEE` ai profili supportati (come da specifica §10.4).

### 3.2 Sensitivity Analysis — Phase SA-3 (differita)
Riferimento: [Specifica Sensitivity Analysis §9–10](methodology/sensitivity-analysis-spec.md).
- [ ] Perturbazione per singolo vettore energetico (`energyPrices.<carrier>.pricePerKwh` e `.annualIncrease`) e per singolo uso finale (`energyInputs.<endUse>.specificConsumption`, `pv.pvProductionKwh`).
- [ ] Latin Hypercube Sampling (LHS) + Monte Carlo per distribuzioni di output (`P10 / P50 / P90`).
- [ ] Indici di Sobol (Saltelli 2010) e valutazione di worker thread / coda background per run > 10 s.
- [ ] Inclusione dei risultati di Sensitivity Analysis negli export PDF/XLSX.
- [ ] Affinamento della fixture `tests/fixtures/vala-gard.ts` se saranno disponibili gli spacchettamenti di costo per singola voce.

### 3.3 Account, feature UI riservate e manutenzione tecnica
- [ ] **Riabilitazione flusso account (login/registrazione)** in `src/components/landing/landing-cta.tsx` e policy di accesso per dati di costo confidenziali (oggi l'app apre una sessione anonima automatica su `/projects`, pur mantenendo `/login` e `/register`).
- [ ] **Cablaggio UI delle procedure `@future` già presenti nei router tRPC**:
  - `src/server/trpc/routers/cost-item.ts`: eliminazione voce di costo e import/paste massivo.
  - `src/server/trpc/routers/project.ts`: eliminazione progetto e gestione collaboratori/team.
- [ ] **Migrazione linting per Next.js 16**: eseguire `npx @next/codemod@canary next-lint-to-eslint-cli .` per sostituire il comando deprecato `next lint` prima di un futuro upgrade di Next.js.

---

## 4. Decisioni di prodotto aperte (perimetro `v2.0`)

Sintesi delle 9 decisioni aperte originariamente elencate in [Modernizzazione metodologica e visuale](methodology/lcc-methodology-and-visualization.md) (sezione *Open issues*):

| # | Tema | Opzioni / nodo decisionale | Stato |
|---|---|---|---|
| 1 | **Periodo di analisi default** | 30 anni (allineato a EPBD cost-optimal / gare PA) vs 50 anni (Level(s)) vs attuale default 40 anni CRAVEzero | [ ] Da decidere |
| 2 | **Modulo carbonio / LCA** | Includere nel primo ciclo `v2.0` o separare in un modulo successivo dato il panorama frammentato dei dataset EPD italiani | [ ] Da decidere |
| 3 | **Stack grafici UI** | Mantenere Recharts (+ SVG server-side per PDF) o consolidare su ECharts/Plotly per visualizzazioni avanzate v2.0 | [ ] Da decidere |
| 4 | **Multi-valuta** | Solo `EUR` o supporto multi-valuta con tassi storici | [ ] Da decidere |
| 5 | **Policy accesso anonimo** | Definire confini tra progetti demo pubblici e progetti privati con prezzi di mercato confidenziali | [ ] Da decidere |
| 6 | **Reference cases di validazione pubblici** | Confermare il set di 4–6 benchmark (es. 2 casi CRAVEzero rettificati + 2 Pernetti et al. 2021 + 2 NIST BLCC) | [ ] Da decidere |
| 7 | **Audience prioritaria** | Ordine di priorità tra progettisti, ricercatori, decisori PA e sviluppatori per il polish delle viste | [ ] Da decidere |
| 8 | **Architettura layer incertezza (SA-3)** | Worker pool server-side / job queue Postgres vs Web Workers client-side | [ ] Da decidere |
| 9 | **Database EPD** | Scegliere il connettore primario (ÖKOBAUDAT, INIES, EPD International) o adapter multipli | [ ] Da decidere |
