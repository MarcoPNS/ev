"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";

ChartJS.register(LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const CHART_COLORS = [
  "#4e79a7",
  "#f28e2b",
  "#e15759",
  "#76b7b2",
  "#59a14f",
  "#edc948",
  "#b07aa1",
  "#ff9da7",
  "#9c755f",
  "#1f77b4",
];

const EUR = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const EUR0 = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const KM = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });

const ROWS_PER_PAGE = 25;

const DEFAULT_PARAMS = { km: 1000, kwhPer100km: 15, acShare: 60, roamingShare: 20 };
const DEFAULT_FILTERS = { hideNoRoaming: false, hideBaseFee: false, network: "all" };
const DEFAULT_SORT = { key: "total", dir: "asc" };
const SORTABLE_KEYS = ["name", "basicFee", "acPrice", "dcPrice", "acRoamingPrice", "dcRoamingPrice", "total"];

const NUMBER_CELL_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

function toNumber(value) {
  const number = typeof value === "number" ? value : Number.parseFloat(String(value));
  return Number.isFinite(number) ? number : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function safePrice(value) {
  const number = toNumber(value);
  return number > 0 ? number : 0;
}

function readJson(key, fallback) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "null");
    return parsed && typeof parsed === "object" ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

function numberFromParam(search, key, fallback) {
  if (!search.has(key)) return fallback;
  const value = Number.parseFloat(search.get(key));
  return Number.isFinite(value) ? value : fallback;
}

function boolFromParam(search, key, fallback) {
  if (!search.has(key)) return fallback;
  return search.get(key) === "1";
}

function formatRoamingPrice(provider, key) {
  const value = safePrice(provider[key]);
  return provider.roamingAvailable === false || value === 0 ? "n.a." : EUR.format(value);
}

export default function ProvidersClient({ providers }) {
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [ready, setReady] = useState(false);
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const [commentPopup, setCommentPopup] = useState({ open: false, text: "", name: "" });

  useEffect(() => {
    const storedParams = readJson("ev_params", DEFAULT_PARAMS);
    const storedFilters = readJson("ev_filters", DEFAULT_FILTERS);
    const storedSort = readJson("ev_sort", DEFAULT_SORT);
    const search = new URLSearchParams(window.location.search);

    setParams({
      km: numberFromParam(search, "km", toNumber(storedParams.km)),
      kwhPer100km: numberFromParam(search, "kwh", toNumber(storedParams.kwhPer100km)),
      acShare: numberFromParam(search, "ac", toNumber(storedParams.acShare)),
      roamingShare: numberFromParam(search, "roaming", toNumber(storedParams.roamingShare)),
    });
    setFilters({
      hideNoRoaming: boolFromParam(search, "noRoaming", Boolean(storedFilters.hideNoRoaming)),
      hideBaseFee: boolFromParam(search, "noFee", Boolean(storedFilters.hideBaseFee)),
      network: search.get("network") ?? storedFilters.network ?? DEFAULT_FILTERS.network,
    });
    const sortKey = search.get("sort") ?? storedSort.key;
    const sortDir = search.get("dir") ?? storedSort.dir;
    setSort({
      key: SORTABLE_KEYS.includes(sortKey) ? sortKey : DEFAULT_SORT.key,
      dir: sortDir === "desc" ? "desc" : "asc",
    });
    const pageParam = numberFromParam(search, "page", 0);
    setPage(pageParam > 1 ? Math.round(pageParam) - 1 : 0);
    setReady(true);
  }, []);

  const km = Math.max(0, toNumber(params.km));
  const kwhPer100km = Math.max(0, toNumber(params.kwhPer100km));
  const acShare = clamp(toNumber(params.acShare), 0, 100);
  const roamingShare = clamp(toNumber(params.roamingShare), 0, 100);

  const allNetworks = Array.from(new Set(providers.flatMap((provider) => provider.supportedNetworks || []))).sort(
    (a, b) => a.localeCompare(b, "de"),
  );
  const activeNetwork =
    filters.network === "all" || allNetworks.includes(filters.network) ? filters.network : "all";

  const maxKm = Math.max(100, Math.ceil((km * 1.1) / 100) * 100);
  const step = maxKm > 1000 ? 250 : 100;
  const kmSteps = [];
  for (let distance = 0; distance <= maxKm; distance += step) kmSteps.push(distance);

  function calcTotal(provider, distance) {
    const kWh = (distance / 100) * kwhPer100km;
    const acRatio = acShare / 100;
    const dcRatio = 1 - acRatio;
    const roamingAvailable =
      provider.roamingAvailable !== false &&
      safePrice(provider.acRoamingPrice) > 0 &&
      safePrice(provider.dcRoamingPrice) > 0;
    const roamingRatio = roamingAvailable ? roamingShare / 100 : 0;
    const localRatio = 1 - roamingRatio;
    const energyCost =
      kWh * acRatio * localRatio * safePrice(provider.acPrice) +
      kWh * acRatio * roamingRatio * safePrice(provider.acRoamingPrice) +
      kWh * dcRatio * localRatio * safePrice(provider.dcPrice) +
      kWh * dcRatio * roamingRatio * safePrice(provider.dcRoamingPrice);
    return safePrice(provider.basicFee) + energyCost;
  }

  let visibleProviders = providers.filter((provider) => !provider.hidden);
  if (filters.hideNoRoaming) {
    visibleProviders = visibleProviders.filter(
      (provider) =>
        provider.roamingAvailable !== false &&
        safePrice(provider.acRoamingPrice) > 0 &&
        safePrice(provider.dcRoamingPrice) > 0,
    );
  }
  if (filters.hideBaseFee) {
    visibleProviders = visibleProviders.filter((provider) => safePrice(provider.basicFee) === 0);
  }
  if (activeNetwork !== "all") {
    visibleProviders = visibleProviders.filter((provider) => (provider.supportedNetworks || []).includes(activeNetwork));
  }

  const results = visibleProviders.map((provider) => ({
    name: provider.name,
    totals: kmSteps.map((distance) => calcTotal(provider, distance)),
    total: calcTotal(provider, km),
    ...provider,
  }));

  function getSortValue(result, key) {
    if (key === "name") return result.name ?? "";
    return toNumber(result[key]);
  }

  const sortedResults = [...results].sort((a, b) => {
    const left = getSortValue(a, sort.key);
    const right = getSortValue(b, sort.key);
    if (typeof left === "number" && typeof right === "number") {
      return sort.dir === "asc" ? left - right : right - left;
    }
    return sort.dir === "asc"
      ? String(left).localeCompare(String(right), "de", { sensitivity: "base" })
      : String(right).localeCompare(String(left), "de", { sensitivity: "base" });
  });

  const pageCount = Math.max(1, Math.ceil(sortedResults.length / ROWS_PER_PAGE));
  const currentPage = Math.min(page, pageCount - 1);
  const pagedResults = sortedResults.slice(currentPage * ROWS_PER_PAGE, (currentPage + 1) * ROWS_PER_PAGE);

  const chartResults = [...results].sort((a, b) => a.total - b.total).slice(0, 10);

  const axisColor = prefersDark ? "#b8b8b8" : "#5f6368";
  const gridColor = prefersDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)";

  const chartData = {
    datasets: chartResults.map((result, index) => ({
      label: result.name,
      data: kmSteps.map((distance, distanceIndex) => ({ x: distance, y: result.totals[distanceIndex] })),
      borderColor: CHART_COLORS[index % CHART_COLORS.length],
      backgroundColor: CHART_COLORS[index % CHART_COLORS.length],
      borderWidth: 2,
      pointRadius: 0,
      fill: false,
      tension: 0.2,
    })),
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    locale: "de-DE",
    animation: reduceMotion ? false : undefined,
    interaction: { mode: "nearest", axis: "x", intersect: false },
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: axisColor, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 12, font: { size: 11 } },
      },
      tooltip: {
        callbacks: {
          title: (items) => (items.length ? `${KM.format(items[0].parsed.x)} km pro Monat` : ""),
          label: (context) => `${context.dataset.label}: ${EUR.format(context.parsed.y)}`,
        },
      },
    },
    scales: {
      x: {
        type: "linear",
        title: { display: true, text: "km pro Monat", color: axisColor },
        ticks: { color: axisColor, callback: (value) => KM.format(value) },
        grid: { color: gridColor },
      },
      y: {
        title: { display: true, text: "Monatliche Kosten", color: axisColor },
        ticks: { color: axisColor, callback: (value) => EUR0.format(value) },
        grid: { color: gridColor },
      },
    },
  };

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem("ev_params", JSON.stringify(params));
    window.localStorage.setItem("ev_filters", JSON.stringify(filters));
    window.localStorage.setItem("ev_sort", JSON.stringify(sort));
  }, [ready, params, filters, sort]);

  useEffect(() => {
    if (!ready) return;
    const search = new URLSearchParams({
      km: String(toNumber(params.km)),
      kwh: String(toNumber(params.kwhPer100km)),
      ac: String(toNumber(params.acShare)),
      roaming: String(toNumber(params.roamingShare)),
      noRoaming: filters.hideNoRoaming ? "1" : "0",
      noFee: filters.hideBaseFee ? "1" : "0",
      network: activeNetwork,
      sort: sort.key,
      dir: sort.dir,
      page: String(currentPage + 1),
    });
    window.history.replaceState(null, "", `${window.location.pathname}?${search.toString()}`);
  }, [ready, params, filters, activeNetwork, sort, currentPage]);

  function handleNumberChange(key, raw) {
    setParams((previous) => ({ ...previous, [key]: raw === "" ? "" : toNumber(raw) }));
  }

  function handleNumberBlur(key) {
    setParams((previous) => ({
      ...previous,
      [key]: previous[key] === "" ? DEFAULT_PARAMS[key] : previous[key],
    }));
  }

  function updateFilters(patch) {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPage(0);
  }

  function handleSort(key) {
    setSort((previous) =>
      previous.key === key
        ? { key, dir: previous.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
    setPage(0);
  }

  function resetAll() {
    setParams(DEFAULT_PARAMS);
    setFilters(DEFAULT_FILTERS);
    setSort(DEFAULT_SORT);
    setPage(0);
  }

  function closeCommentPopup() {
    setCommentPopup({ open: false, text: "", name: "" });
  }

  const atDefaults =
    toNumber(params.km) === DEFAULT_PARAMS.km &&
    toNumber(params.kwhPer100km) === DEFAULT_PARAMS.kwhPer100km &&
    toNumber(params.acShare) === DEFAULT_PARAMS.acShare &&
    toNumber(params.roamingShare) === DEFAULT_PARAMS.roamingShare &&
    !filters.hideNoRoaming &&
    !filters.hideBaseFee &&
    activeNetwork === "all" &&
    sort.key === DEFAULT_SORT.key &&
    sort.dir === DEFAULT_SORT.dir;

  const columns = [
    { key: "name", label: "Anbieter", align: "left" },
    { key: "basicFee", label: "Grundgebühr", align: "right" },
    { key: "acPrice", label: "AC-Preis", align: "right" },
    { key: "dcPrice", label: "DC-Preis", align: "right" },
    { key: "acRoamingPrice", label: "AC Roaming", align: "right" },
    { key: "dcRoamingPrice", label: "DC Roaming", align: "right" },
    { key: "total", label: "Monatspreis", align: "right" },
    { key: null, label: "Info", align: "center" },
  ];

  return (
    <Box sx={{ maxWidth: 1200, mx: "auto", p: { xs: 2, sm: 3 } }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" component="h1" gutterBottom sx={{ textWrap: "balance" }}>
            EV-Ladepreis-Vergleich
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Monatliche Kosten nach Fahrleistung, AC-/DC-Anteil und Roaming vergleichen.
          </Typography>
        </Box>
        <Button onClick={resetAll} disabled={atDefaults} variant="outlined">
          Zurücksetzen
        </Button>
      </Box>

      <Box component="form" onSubmit={(event) => event.preventDefault()} sx={{ mb: 3 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
            gap: 2,
            mb: 2,
          }}
        >
          <TextField
            label="km pro Monat"
            name="km"
            type="number"
            value={params.km}
            onChange={(event) => handleNumberChange("km", event.target.value)}
            onBlur={() => handleNumberBlur("km")}
            autoComplete="off"
            slotProps={{ htmlInput: { inputMode: "numeric", min: 0 } }}
            fullWidth
          />
          <TextField
            label="Verbrauch (kWh/100 km)"
            name="kwhPer100km"
            type="number"
            value={params.kwhPer100km}
            onChange={(event) => handleNumberChange("kwhPer100km", event.target.value)}
            onBlur={() => handleNumberBlur("kwhPer100km")}
            autoComplete="off"
            slotProps={{ htmlInput: { inputMode: "decimal", min: 0 } }}
            fullWidth
          />
          <TextField
            label="AC-Anteil (%)"
            name="acShare"
            type="number"
            value={params.acShare}
            onChange={(event) => handleNumberChange("acShare", event.target.value)}
            onBlur={() => handleNumberBlur("acShare")}
            autoComplete="off"
            slotProps={{ htmlInput: { inputMode: "numeric", min: 0, max: 100 } }}
            fullWidth
          />
          <TextField
            label="Roaming-Anteil (%)"
            name="roamingShare"
            type="number"
            value={params.roamingShare}
            onChange={(event) => handleNumberChange("roamingShare", event.target.value)}
            onBlur={() => handleNumberBlur("roamingShare")}
            autoComplete="off"
            slotProps={{ htmlInput: { inputMode: "numeric", min: 0, max: 100 } }}
            fullWidth
          />
        </Box>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={filters.hideNoRoaming}
                onChange={(event) => updateFilters({ hideNoRoaming: event.target.checked })}
              />
            }
            label="Nur Anbieter mit Roaming"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={filters.hideBaseFee}
                onChange={(event) => updateFilters({ hideBaseFee: event.target.checked })}
              />
            }
            label="Nur Anbieter ohne Grundgebühr"
          />
          <TextField
            select
            label="Netzwerk"
            name="network"
            value={activeNetwork}
            onChange={(event) => updateFilters({ network: event.target.value })}
            autoComplete="off"
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="all">Alle Netzwerke</MenuItem>
            {allNetworks.map((network) => (
              <MenuItem key={network} value={network}>
                {network}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Box>

      {sortedResults.length === 0 ? (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={resetAll}>
              Zurücksetzen
            </Button>
          }
        >
          Keine Anbieter passen zu den gewählten Filtern.
        </Alert>
      ) : (
        <>
          <Box
            sx={{
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              p: 2,
              mb: 3,
            }}
          >
            <Typography variant="subtitle1" component="div" sx={{ fontWeight: 600 }}>
              Kostenverlauf
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block" }}>
              Top {chartResults.length} günstigste Anbieter bei {KM.format(km)} km pro Monat
            </Typography>
            <Box sx={{ height: { xs: 260, sm: 340 } }}>
              <Line
                data={chartData}
                options={chartOptions}
                aria-label={`Liniendiagramm der monatlichen Ladekosten für die ${chartResults.length} günstigsten Anbieter`}
              />
            </Box>
          </Box>

          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 2,
              flexWrap: "wrap",
              mb: 1,
            }}
          >
            <Typography variant="body2" color="text.secondary" aria-live="polite">
              {sortedResults.length} Anbieter
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Preise in € · Arbeitspreise je kWh · Monatspreis für {KM.format(km)} km
            </Typography>
          </Box>

          <Paper variant="outlined">
            <TableContainer>
              <Table
                size="small"
                aria-label="Ladepreise der Anbieter"
                sx={{ minWidth: 1000, "& th, & td": { px: 1.5 } }}
              >
                <TableHead>
                  <TableRow>
                    {columns.map((column) => (
                      <TableCell
                        key={column.label}
                        align={column.align}
                        sortDirection={column.key && sort.key === column.key ? sort.dir : false}
                        sx={column.align === "right" ? { whiteSpace: "nowrap" } : undefined}
                      >
                        {column.key ? (
                          <Box
                            sx={{
                              display: "flex",
                              justifyContent: column.align === "right" ? "flex-end" : "flex-start",
                            }}
                          >
                            <TableSortLabel
                              active={sort.key === column.key}
                              direction={sort.key === column.key ? sort.dir : "asc"}
                              onClick={() => handleSort(column.key)}
                            >
                              {column.label}
                            </TableSortLabel>
                          </Box>
                        ) : (
                          column.label
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pagedResults.map((result) => (
                    <TableRow key={`${result.sourceProviderId ?? ""}-${result.name}`} hover>
                      <TableCell sx={{ minWidth: 220 }}>
                        {result.link ? (
                          <Link
                            href={result.link}
                            target="_blank"
                            rel={
                              result.isAffiliate ? "nofollow sponsored noopener noreferrer" : "noopener noreferrer"
                            }
                            sx={result.isAffiliate ? { fontWeight: 600 } : undefined}
                          >
                            {result.name}
                            {result.isAffiliate ? " *" : ""}
                          </Link>
                        ) : (
                          result.name
                        )}
                      </TableCell>
                      <TableCell align="right" sx={NUMBER_CELL_SX}>
                        {EUR.format(safePrice(result.basicFee))}
                      </TableCell>
                      <TableCell align="right" sx={NUMBER_CELL_SX}>
                        {EUR.format(safePrice(result.acPrice))}
                      </TableCell>
                      <TableCell align="right" sx={NUMBER_CELL_SX}>
                        {EUR.format(safePrice(result.dcPrice))}
                      </TableCell>
                      <TableCell align="right" sx={NUMBER_CELL_SX}>
                        {formatRoamingPrice(result, "acRoamingPrice")}
                      </TableCell>
                      <TableCell align="right" sx={NUMBER_CELL_SX}>
                        {formatRoamingPrice(result, "dcRoamingPrice")}
                      </TableCell>
                      <TableCell align="right" sx={{ ...NUMBER_CELL_SX, fontWeight: 600 }}>
                        {EUR.format(safePrice(result.total))}
                      </TableCell>
                      <TableCell align="center">
                        {result.comment ? (
                          <IconButton
                            size="small"
                            aria-label={`Kommentar zu ${result.name} anzeigen`}
                            title="Kommentar anzeigen"
                            onClick={() =>
                              setCommentPopup({ open: true, text: result.comment, name: result.name })
                            }
                          >
                            <InfoOutlinedIcon fontSize="small" />
                          </IconButton>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={sortedResults.length}
              page={currentPage}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              rowsPerPage={ROWS_PER_PAGE}
              rowsPerPageOptions={[ROWS_PER_PAGE]}
              labelRowsPerPage="Pro Seite"
              labelDisplayedRows={({ from, to, count }) => `${from}–${to} von ${count}`}
              getItemAriaLabel={(type) =>
                type === "first"
                  ? "Erste Seite"
                  : type === "last"
                    ? "Letzte Seite"
                    : type === "next"
                      ? "Nächste Seite"
                      : "Vorherige Seite"
              }
              sx={{ borderTop: 1, borderColor: "divider" }}
            />
          </Paper>
        </>
      )}

      <Dialog
        open={commentPopup.open}
        onClose={closeCommentPopup}
        aria-labelledby="comment-dialog-title"
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle id="comment-dialog-title" sx={{ position: "relative", pr: 6 }}>
          {commentPopup.name ? `Kommentar zu ${commentPopup.name}` : "Kommentar"}
          <IconButton
            aria-label="Schließen"
            onClick={closeCommentPopup}
            sx={{ position: "absolute", right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography sx={{ whiteSpace: "pre-line" }}>{commentPopup.text}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeCommentPopup}>Schließen</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
