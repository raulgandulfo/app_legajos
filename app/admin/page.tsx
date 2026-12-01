"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

interface Session { username: string; rol: string; }
interface Asociado { cuil: string; nro_asociado?: string; nro_legajo?: string; nombre_completo: string; dni?: string; domicilio?: string; localidad?: string; provincia?: string; telefono?: string; sector?: string; categoria?: string; fecha_ingreso?: string; fecha_salida?: string; activo?: boolean; estado_civil?: string; hijos?: number; fecha_nacimiento?: string; }
interface Sector { id: number; nombre: string; }
interface Prestamo { id: number; cuil_asociado: string; fecha_otorgamiento: string; monto_total: number; cantidad_cuotas: number; prestamos_cuotas?: Cuota[]; maestro_asociados?: { nombre_completo: string }; }
interface Cuota { id: number; numero_cuota: number; monto_cuota: number; fecha_vencimiento: string; estado: string; }
interface Sancion { id: number; cuil_asociado: string; tipo: string; fecha_desde: string; fecha_hasta: string; motivo: string; maestro_asociados?: { nombre_completo: string; nro_legajo?: string; nro_asociado?: string }; }
interface AusenciaMedica { id: number; cuil_asociado: string; fecha_desde: string; fecha_hasta: string; motivo: string; maestro_asociados?: { nombre_completo: string }; }
interface Usuario { id: number; username: string; rol: string; }

function fmt(v: number) { return v.toLocaleString("es-AR", { minimumFractionDigits: 2 }); }
function parseArgNum(s: unknown): number {
  const str = String(s ?? "").trim();
  if (!str || str === "null" || str === "0") return 0;
  const lastComma = str.lastIndexOf(",");
  const lastDot = str.lastIndexOf(".");
  if (lastComma > lastDot) {
    return parseFloat(str.replace(/\./g, "").replace(",", ".")) || 0;
  }
  return parseFloat(str.replace(/,/g, "")) || 0;
}
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl p-5 mb-4 shadow border border-gray-100 ${className}`}>{children}</div>;
}
function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-sm font-semibold text-gray-600 mb-1">{children}</label>;
}
function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 ${className}`} {...props} />;
}
function Select({ children, className = "", ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`w-full px-3 py-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-blue-400 ${className}`} {...props}>{children}</select>;
}
function Btn({ children, variant = "primary", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) {
  const base = "px-4 py-2 rounded-lg font-semibold text-sm transition-colors ";
  const v = variant === "primary" ? "bg-blue-500 hover:bg-blue-600 text-white" : variant === "danger" ? "bg-red-500 hover:bg-red-600 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200";
  return <button className={base + v + " " + className} {...props}>{children}</button>;
}
function Alert({ msg }: { msg: { text: string; ok: boolean; key?: number } | null }) {
  if (!msg) return null;
  return <div key={msg.key} className={`p-3 rounded-lg text-sm mb-4 animate-pulse-once ${msg.ok ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>{msg.text}</div>;
}

export default function AdminPage() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(""); const [pass, setPass] = useState("");
  const [loginMsg, setLoginMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [seccion, setSeccion] = useState("dashboard");
  const [msg, setMsgRaw] = useState<{ text: string; ok: boolean; key: number } | null>(null);
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setMsg = useCallback((m: { text: string; ok: boolean } | null) => {
    if (msgTimer.current) clearTimeout(msgTimer.current);
    if (!m) { setMsgRaw(null); return; }
    setMsgRaw({ ...m, key: Date.now() });
    msgTimer.current = setTimeout(() => setMsgRaw(null), 4000);
  }, []);

  // --- Datos ---
  const [asociados, setAsociados] = useState<Asociado[]>([]);
  const [sectores, setSectores] = useState<Sector[]>([]);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [periodos, setPeriodos] = useState<string[]>([]);

  // --- Asociados ---
  const [asoTab, setAsoTab] = useState("nuevo");
  const [filtro, setFiltro] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"activos" | "bajas" | "todos">("activos");
  const [todosAsociados, setTodosAsociados] = useState<Asociado[]>([]);
  const [editAso, setEditAso] = useState<Asociado | null>(null);
  const [asoForm, setAsoForm] = useState<Partial<Asociado>>({});
  const [importFile, setImportFile] = useState<File | null>(null);
  const [sobreescribir, setSobreescribir] = useState(false);
  const [importing, setImporting] = useState(false);
  const [legajoCuil, setLegajoCuil] = useState<string | null>(null);
  const [legajoData, setLegajoData] = useState<{ aso: Asociado | null; prestamos: Prestamo[]; sanciones: Sancion[]; medico: AusenciaMedica[]; caps: { id: number; titulo: string; fecha: string; duracion_hs?: number; resultado?: string; observaciones?: string }[] }>({ aso: null, prestamos: [], sanciones: [], medico: [], caps: [] });
  const [legajoCargando, setLegajoCargando] = useState(false);

  // --- Préstamos ---
  const [preTab, setPreTab] = useState("nuevo");
  const [preCuil, setPreCuil] = useState("");
  const [preMonto, setPreMonto] = useState(0);
  const [preCuotas, setPreCuotas] = useState(6);
  const [preFecha, setPreFecha] = useState(new Date().toISOString().slice(0, 10));
  const [preFechasVto, setPreFechasVto] = useState<string[]>([]);
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [preEditCuil, setPreEditCuil] = useState("");
  const [cuotasEdit, setCuotasEdit] = useState<Record<number, { fecha: string; estado: string }>>({});
  const [preRepCuil, setPreRepCuil] = useState("");
  const [preRepData, setPreRepData] = useState<Prestamo[]>([]);
  const [preRepDesde, setPreRepDesde] = useState("");
  const [preRepHasta, setPreRepHasta] = useState("");
  const [preRepVtoDesde, setPreRepVtoDesde] = useState("");
  const [preRepVtoHasta, setPreRepVtoHasta] = useState("");
  const [preRepLoading, setPreRepLoading] = useState(false);
  // Anticipos
  const [antTab, setAntTab] = useState("nuevo");
  const [antCuil, setAntCuil] = useState("");
  const [antMonto, setAntMonto] = useState(0);
  const [antFecha, setAntFecha] = useState(new Date().toISOString().slice(0, 10));
  const [antObs, setAntObs] = useState("");
  const [antEditCuil, setAntEditCuil] = useState("");
  const [anticipos, setAnticipos] = useState<{ id: number; cuil_asociado: string; monto: number; fecha_solicitud: string; estado: string; observaciones?: string; maestro_asociados?: { nombre_completo: string; nro_asociado?: string; nro_legajo?: string; sector?: string } }[]>([]);
  const [antEditData, setAntEditData] = useState<Record<number, { monto: number; fecha: string; estado: string; obs: string }>>({});
  const [antRepCuil, setAntRepCuil] = useState("");
  const [antRepData, setAntRepData] = useState<typeof anticipos>([]);
  const [antRepEdit, setAntRepEdit] = useState<Record<number, string>>({});
  const [antRepDesde, setAntRepDesde] = useState("");
  const [antRepHasta, setAntRepHasta] = useState("");
  const [antRepLoading, setAntRepLoading] = useState(false);
  const [antRepSectores, setAntRepSectores] = useState<string[]>([]);
  const [antRepSectoresAll, setAntRepSectoresAll] = useState(true);
  const [antRepSectorOpen, setAntRepSectorOpen] = useState(false);

  // --- Sanciones ---
  const [sanTab, setSanTab] = useState("nueva");
  const [sanCuil, setSanCuil] = useState("");
  const [sanTipo, setSanTipo] = useState("Apercibimiento");
  const [sanFechaSancion, setSanFechaSancion] = useState(new Date().toISOString().slice(0, 10));
  const [sanDesde, setSanDesde] = useState(new Date().toISOString().slice(0, 10));
  const [sanHasta, setSanHasta] = useState(new Date().toISOString().slice(0, 10));
  const [sanMotivo, setSanMotivo] = useState("");
  const [sanReporte, setSanReporte] = useState<Sancion[]>([]);
  const [sanRepCuil, setSanRepCuil] = useState("");
  const [sanRepDesde, setSanRepDesde] = useState("");
  const [sanRepHasta, setSanRepHasta] = useState("");
  const [sanEditId, setSanEditId] = useState<number | null>(null);
  const [sanEditData, setSanEditData] = useState<{ tipo: string; fecha_desde: string; fecha_hasta: string; motivo: string }>({ tipo: "", fecha_desde: "", fecha_hasta: "", motivo: "" });

  // --- Inasistencias ---
  const [medTab, setMedTab] = useState("nueva");
  const [medCuil, setMedCuil] = useState("");
  const [medFechaDesde, setMedFechaDesde] = useState(new Date().toISOString().slice(0, 10));
  const [medFechaHasta, setMedFechaHasta] = useState(new Date().toISOString().slice(0, 10));
  const [medMotivo, setMedMotivo] = useState("");
  const [medHistCuil, setMedHistCuil] = useState("");
  const [medHistorial, setMedHistorial] = useState<AusenciaMedica[]>([]);
  const [medRepCuil, setMedRepCuil] = useState("");
  const [medRepDesde, setMedRepDesde] = useState("");
  const [medRepHasta, setMedRepHasta] = useState("");

  // --- Capacitaciones ---
  const [capTab, setCapTab] = useState("nueva");
  const [capCuil, setCapCuil] = useState("");
  const [capTitulo, setCapTitulo] = useState("");
  const [capFecha, setCapFecha] = useState(new Date().toISOString().slice(0, 10));
  const [capDuracion, setCapDuracion] = useState("");
  const [capResultado, setCapResultado] = useState("Aprobado");
  const [capObs, setCapObs] = useState("");
  const [capReporte, setCapReporte] = useState<{ id: number; cuil_asociado: string; titulo: string; fecha: string; duracion_hs?: number; resultado?: string; observaciones?: string; maestro_asociados?: { nombre_completo: string } }[]>([]);
  const [capRepCuil, setCapRepCuil] = useState("");
  const [capRepDesde, setCapRepDesde] = useState("");
  const [capRepHasta, setCapRepHasta] = useState("");

  // --- Confirmaciones ---
  const [confData, setConfData] = useState<{ cuil: string; periodo: string; fecha_confirmacion: string; ip: string; maestro_asociados?: { nombre_completo?: string; nro_asociado?: string } }[]>([]);
  const [confPeriodoSel, setConfPeriodoSel] = useState("");
  const [confCargando, setConfCargando] = useState(false);

  // --- Audit Log ---
  const [auditData, setAuditData] = useState<{ id: number; username: string; accion: string; detalle: string; fecha: string }[]>([]);
  const [auditCargando, setAuditCargando] = useState(false);
  const [auditUser, setAuditUser] = useState("");
  const [auditDesde, setAuditDesde] = useState("");
  const [auditHasta, setAuditHasta] = useState("");

  // --- Archivo Banco ---
  const [bancoFile, setBancoFile] = useState<File | null>(null);
  const [bancoFecha, setBancoFecha] = useState(new Date().toISOString().slice(0, 10));
  const [bancoPreview, setBancoPreview] = useState<{ nombre: string; cuil: string; cbu: string; importe: number }[]>([]);
  const [bancoMsg, setBancoMsg] = useState("");
  const [bancoEfectivo, setBancoEfectivo] = useState<{ nombre: string; formaPago: string; importe: number }[]>([]);

  // --- Usuarios ---
  const [uTab, setUTab] = useState("nuevo");
  const [nuUser, setNuUser] = useState(""); const [nuPass, setNuPass] = useState(""); const [nuRol, setNuRol] = useState("auxiliar");
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [blanqUser, setBlanqUser] = useState(""); const [blanqPass, setBlanqPass] = useState("");
  const [accesosSel, setAccesosSel] = useState<Set<string>>(new Set());
  const [accesosFilter, setAccesosFilter] = useState("");

  // --- Excel Liquidaciones ---
  const [liqFile, setLiqFile] = useState<File | null>(null);
  const [liqPeriodo, setLiqPeriodo] = useState("");
  const [liqCargando, setLiqCargando] = useState(false);
  const [excelTab, setExcelTab] = useState("cargar");
  const [periodoBusq, setPeriodoBusq] = useState("");
  const [editLiqPeriodo, setEditLiqPeriodo] = useState("");
  const [editLiqCuil, setEditLiqCuil] = useState("");
  const [editLiqFile, setEditLiqFile] = useState<File | null>(null);
  const [editLiqCargando, setEditLiqCargando] = useState(false);

  // --- Recibos ---
  const [periodosSel, setPeriodosSel] = useState<string[]>([]);
  const [tituloRecibo, setTituloRecibo] = useState("");
  const [fechaEm, setFechaEm] = useState(new Date().toISOString().slice(0, 10));
  const [genRecibos, setGenRecibos] = useState(false);
  const [reciboFiltroTipo, setReciboFiltroTipo] = useState<"todos" | "sector" | "persona">("todos");
  const [reciboFiltroSector, setReciboFiltroSector] = useState("");
  const [reciboFiltroCuil, setReciboFiltroCuil] = useState("");

  // --- Sectores ---
  const [nuSector, setNuSector] = useState("");

  // --- Reportes ---
  const [repFechaDesde, setRepFechaDesde] = useState("");
  const [repFechaHasta, setRepFechaHasta] = useState("");
  const [repCuil, setRepCuil] = useState("");
  const [repSector, setRepSector] = useState("");
  const [repLiqCuil, setRepLiqCuil] = useState("");
  const [repLiqPeriodos, setRepLiqPeriodos] = useState<string[]>([]);
  const [repLiqPeriodosSel, setRepLiqPeriodosSel] = useState<string[]>([]);
  const [repLiqRows, setRepLiqRows] = useState<{ descripcion: string; tipo_concepto: string; cantidad: number; importe: number; neto?: number; jornal_basico?: number; sector?: string; categoria?: string; periodo?: string }[]>([]);
  const [repLiqLoading, setRepLiqLoading] = useState(false);

  // --- Costos por sector ---
  const [costSectoresSel, setCostSectoresSel] = useState<string[]>([]);
  const [costSectoresAll, setCostSectoresAll] = useState(true);
  const [costPeriodosSel, setCostPeriodosSel] = useState<string[]>([]);
  const [costLoading, setCostLoading] = useState(false);
  const [costData, setCostData] = useState<{ cuil: string; nombre: string; legajo: string; sector: string; rem: number; noRem: number; ret: number; neto: number }[] | null>(null);


  // --- Dashboard ---
  const [dash, setDash] = useState<{ totalActivos: number; cuotasPendientes: number; cuotasVencidas: number; sancionesVigentes: number; inasistencias30: number } | null>(null);

  // --- Búsqueda global ---
  const [globalQ, setGlobalQ] = useState("");
  const [globalOpen, setGlobalOpen] = useState(false);

  // --- Préstamo activo: alerta ---
  const [preActivoAlerta, setPreActivoAlerta] = useState(false);

  // --- Recibos preview ---
  const [reciboPreview, setReciboPreview] = useState<{ total_cuils: number; por_sector: Record<string, { cantidad: number }> } | null>(null);
  const [reciboPreviewLoading, setReciboPreviewLoading] = useState(false);

  // --- Mobile sidebar ---
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth").then(r => r.json()).then(s => {
      if (s?.rol === "admin" || s?.rol === "auxiliar") setSession(s);
      setLoading(false);
    });
  }, []);

  const loadBase = useCallback(async () => {
    const [a, todos, s, c, p] = await Promise.all([
      fetch("/api/asociados?all=1").then(r => r.json()),
      fetch("/api/asociados?all=1&incluir_inactivos=1").then(r => r.json()),
      fetch("/api/sectores").then(r => r.json()),
      fetch("/api/asociados?categorias=1").then(r => r.json()),
      fetch("/api/liquidaciones?list=1").then(r => r.json()),
    ]);
    setAsociados(a); setTodosAsociados(todos); setSectores(s); setCategorias(c); setPeriodos(p);
    if (a.length) { setPreCuil(a[0].cuil); setSanCuil(a[0].cuil); setMedCuil(a[0].cuil); setMedHistCuil(a[0].cuil); setPreEditCuil(a[0].cuil); }
  }, []);

  useEffect(() => {
    if (session) {
      loadBase();
      fetch("/api/dashboard").then(r => r.json()).then(setDash);
    }
  }, [session, loadBase]);

  useEffect(() => {
    const dates: string[] = [];
    const [y, m, d] = preFecha.split("-").map(Number);
    let year = y, month = m, nextDay: number;
    const lastDay = (yr: number, mo: number) => new Date(yr, mo, 0).getDate();
    if (d < 15) {
      nextDay = 15;
    } else if (d < lastDay(year, month)) {
      nextDay = lastDay(year, month);
    } else {
      month++; if (month > 12) { month = 1; year++; }
      nextDay = 15;
    }
    for (let i = 0; i < preCuotas; i++) {
      dates.push(`${year}-${String(month).padStart(2, "0")}-${String(nextDay).padStart(2, "0")}`);
      if (nextDay === 15) {
        nextDay = lastDay(year, month);
      } else {
        month++; if (month > 12) { month = 1; year++; }
        nextDay = 15;
      }
    }
    setPreFechasVto(dates);
  }, [preCuotas, preFecha]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: user, password: pass }) });
    if (!r.ok) { setLoginMsg({ text: "Credenciales incorrectas o sin permiso.", ok: false }); return; }
    const s = await r.json();
    if (!["admin", "auxiliar"].includes(s.rol)) { setLoginMsg({ text: "Sin acceso administrativo.", ok: false }); return; }
    setSession(s);
  }

  async function logout() { await fetch("/api/auth", { method: "DELETE" }); setSession(null); }

  async function guardarAsociado(datos: Partial<Asociado>) {
    const r = await fetch("/api/asociados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...datos, activo: true }) });
    if (!r.ok) { setMsg({ text: "Error al guardar.", ok: false }); return false; }
    setMsg({ text: "✅ Asociado guardado correctamente.", ok: true });
    loadBase();
    return true;
  }

  async function importarMaestro() {
    if (!importFile) return;
    setImporting(true);
    const fd = new FormData();
    fd.append("file", importFile);
    fd.append("sobreescribir", String(sobreescribir));
    const r = await fetch("/api/import", { method: "POST", body: fd });
    const d = await r.json();
    const colInfo = d.columnas?.length ? ` | Columnas detectadas: ${d.columnas.join(", ")}` : "";
    setMsg({ text: `✅ ${d.ok} asociados importados.${d.errores?.length ? ` (${d.errores.length} errores)` : ""}${colInfo}`, ok: true });
    loadBase();
    setImporting(false);
  }

  async function cargarLiquidacion() {
    if (!liqFile || !liqPeriodo) return;
    setLiqCargando(true);
    const XLSX = await import("xlsx");
    const buf = await liqFile.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array", raw: false, codepage: 1252 });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
    // Helper para buscar valor por múltiples nombres de columna posibles
    function col(r: Record<string, unknown>, ...keys: string[]): unknown {
      for (const k of keys) {
        if (r[k] !== null && r[k] !== undefined) return r[k];
      }
      return null;
    }

    const filas = rows.map(r => ({
      cuil: String(r["CUIL"] || "").replace(/-/g, "").replace(/\s/g, "").trim(),
      periodo: liqPeriodo,
      nro_legajo: String(col(r, "Nro. de Legajo", "Nro. Legajo", "Nro Legajo", "Legajo") || "").trim() || null,
      nombre_completo: String(col(r, "Apellido y Nombre", "Nombre y Apellido", "Nombre Completo", "Nombre") || "").trim() || null,
      descripcion: String(col(r, "Descripción Concepto", "Descripcion Concepto", "Descripción", "Descripcion", "Concepto") || "").trim(),
      tipo_concepto: String(col(r, "Tipo de Concepto", "Tipo Concepto", "Tipo") || "").trim(),
      cantidad: parseArgNum(col(r, "Cantidad", "Cant.", "Cant", "Unidades", "Hs.", "Horas")),
      importe: parseArgNum(col(r, "Importe Calc", "Importe Calculado", "Importe", "Monto")),
      sector: String(col(r, "Sector", "Sección", "Seccion", "Area", "Área") || "").trim() || null,
      categoria: String(col(r, "Categoría", "Categoria", "Cat.", "Categ.") || "").trim() || null,
      jornal_basico: parseArgNum(col(r, "Jornal / Básico", "Jornal/Básico", "Jornal/Basico", "Jornal Básico", "Jornal Basico", "Jornal")),
      neto: parseArgNum(col(r, "NETO", "Neto", "Neto a Cobrar")),
      haberes_rem: parseArgNum(col(r, "Haberes remunerativos", "Haberes Remunerativos", "Total Remunerativos")),
      haberes_no_rem: parseArgNum(col(r, "Haberes No remunerativos", "Haberes No Remunerativos", "Total No Remunerativos")),
      retenciones: parseArgNum(col(r, "Retenciones", "Total Retenciones", "Total de Retenciones")),
    })).filter(f => f.cuil && f.cuil !== "null");
    // Verificar CUILs que no están en el maestro y darlos de alta automáticamente
    const cuilsLiq = [...new Set(filas.map(f => f.cuil))];
    const cuilsMaestro = new Set(asociados.map(a => a.cuil));
    const faltantes = cuilsLiq.filter(c => !cuilsMaestro.has(c));
    let altasMsg = "";
    if (faltantes.length > 0) {
      // Tomar la primera fila de cada CUIL faltante para obtener nombre/sector/categoría
      const nuevos = faltantes.map(cuil => {
        const fila = filas.find(f => f.cuil === cuil);
        return {
          cuil,
          nombre_completo: fila?.nombre_completo || null,
          nro_legajo: fila?.nro_legajo || null,
          sector: fila?.sector || null,
          categoria: fila?.categoria || null,
          activo: true,
        };
      });
      for (const aso of nuevos) {
        await fetch("/api/asociados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(aso) });
      }
      const nombresAlta = nuevos.map(a => a.nombre_completo ? `${a.cuil} (${a.nombre_completo})` : a.cuil);
      altasMsg = ` | ➕ ${faltantes.length} asociado(s) dado(s) de alta automáticamente: ${nombresAlta.slice(0, 5).join(", ")}${nombresAlta.length > 5 ? ` y ${nombresAlta.length - 5} más` : ""}.`;
      // Recargar lista de asociados
      fetch("/api/asociados?all=1").then(r => r.json()).then(setAsociados);
    }

    const liqRes = await fetch("/api/liquidaciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filas, reemplazar: true }) });
    const liqData = await liqRes.json();
    if (liqData.errores?.length) {
      setMsg({ text: `⚠️ ${liqData.insertados}/${filas.length} filas insertadas. Errores: ${liqData.errores.join(" | ")}`, ok: false });
      setLiqCargando(false);
      return;
    }

    // Auto-crear sectores únicos encontrados en la liquidación
    const sectoresNuevos = [...new Set(filas.map(f => f.sector).filter(Boolean) as string[])];
    for (const nombre of sectoresNuevos) {
      await fetch("/api/sectores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre }) });
    }

    const cols = rows.length ? Object.keys(rows[0]).join(", ") : "";
    setMsg({ text: `✅ ${liqData.insertados}/${filas.length} registros insertados para ${liqPeriodo}. Columnas: ${cols}${altasMsg}`, ok: true });
    setLiqFile(null); setLiqPeriodo("");
    fetch("/api/liquidaciones?list=1").then(r => r.json()).then(setPeriodos);
    fetch("/api/sectores").then(r => r.json()).then(setSectores);
    setLiqCargando(false);
  }

  async function previewRecibos() {
    if (!periodosSel.length) return;
    setReciboPreviewLoading(true);
    setReciboPreview(null);
    const r = await fetch(`/api/recibos?periodos=${encodeURIComponent(periodosSel.join(","))}`);
    if (r.ok) setReciboPreview(await r.json());
    setReciboPreviewLoading(false);
  }

  async function generarRecibos() {
    if (!periodosSel.length) return;
    setGenRecibos(true);
    const r = await fetch("/api/recibos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ periodos: periodosSel, titulo: periodosSel.join("_"), fecha: fechaEm, filtroTipo: reciboFiltroTipo, filtroSector: reciboFiltroSector, filtroCuil: reciboFiltroCuil }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); setMsg({ text: `Error al generar recibos: ${d.error || r.status}`, ok: false }); setGenRecibos(false); return; }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `Recibos_${periodosSel.join("_").replace(/\s+/g, "_")}.zip`; a.click();
    URL.revokeObjectURL(url);
    setGenRecibos(false);
  }

  async function abrirLegajo(cuil: string) {
    setLegajoCuil(cuil);
    setLegajoCargando(true);
    const [asoR, preR, sanR, medR, capR] = await Promise.all([
      fetch(`/api/asociados?cuil=${cuil}`).then(r => r.json()),
      fetch(`/api/prestamos?cuil=${cuil}`).then(r => r.json()),
      fetch(`/api/sanciones?cuil=${cuil}`).then(r => r.json()),
      fetch(`/api/medico?cuil=${cuil}`).then(r => r.json()),
      fetch(`/api/capacitaciones?cuil=${cuil}`).then(r => r.json()),
    ]);
    setLegajoData({ aso: asoR, prestamos: preR, sanciones: sanR, medico: medR, caps: capR });
    setLegajoCargando(false);
  }

  const fuenteBuscar = todosAsociados.length > 0 ? todosAsociados : asociados;
  const filtrados = fuenteBuscar.filter(a => {
    if (filtroEstado === "activos" && !a.activo) return false;
    if (filtroEstado === "bajas" && a.activo !== false) return false;
    return !filtro || a.nombre_completo.toLowerCase().includes(filtro.toLowerCase()) || a.cuil.includes(filtro);
  }).slice(0, 25);

  const SECCIONES = [
    { id: "dashboard", label: "🏠 Inicio" },
    { id: "asociados", label: "👤 Asociados" },
    { id: "prestamos", label: "💰 Préstamos" },
    { id: "anticipos", label: "⏩ Anticipos" },
    { id: "sanciones", label: "⚠️ Sanciones" },
    { id: "capacitaciones", label: "🎓 Capacitaciones" },
    { id: "inasistencias", label: "🏥 Inasist. Médica" },
    { id: "reportes", label: "📊 Reportes" },
    { id: "recibos", label: "🖨️ Emitir Recibos" },
    { id: "banco", label: "🏦 Archivo Banco" },
    ...(session?.rol === "admin" ? [
      { id: "usuarios", label: "👥 Usuarios" },
      { id: "auditlog", label: "📋 Log de Actividad" },
      { id: "excel", label: "📁 Cargar Excel" },
      { id: "config", label: "🔧 Configuración" },
    ] : []),
  ];

  if (loading) return <div className="flex items-center justify-center h-screen text-gray-400">Cargando...</div>;

  if (!session) return (
    <div className="min-h-screen bg-[#eef2f7]">
      <div className="bg-gradient-to-r from-[#1e293b] to-[#0f172a] text-white px-8 py-4 rounded-2xl mx-6 mt-6">
        <div className="text-xl font-bold">⚙️ Panel Administrativo</div>
        <div className="text-sm opacity-60">Cooperativa Agroindustrial · RRHH</div>
      </div>
      <button onClick={() => router.push("/")} className="ml-6 mt-4 text-sm text-gray-500 hover:text-gray-700">← Volver al inicio</button>
      <div className="flex justify-center mt-8">
        <div className="bg-white rounded-xl shadow p-8 w-full max-w-sm border-t-4 border-t-red-500">
          <h2 className="text-lg font-bold text-[#1e293b] mb-6">🔐 Acceso Administrativo</h2>
          <Alert msg={loginMsg} />
          <form onSubmit={login} className="space-y-4">
            <div><Label>Usuario</Label><Input value={user} onChange={e => setUser(e.target.value)} /></div>
            <div><Label>Contraseña</Label><Input type="password" value={pass} onChange={e => setPass(e.target.value)} /></div>
            <Btn className="w-full justify-center">Ingresar</Btn>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#eef2f7] flex">
      {/* Overlay mobile */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-30 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed md:static z-40 top-0 left-0 h-full md:h-auto w-64 md:w-56 bg-[#1e293b] text-[#e2e8f0] flex flex-col p-4 min-h-screen flex-shrink-0 transition-transform duration-200 ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}>
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Logo" className="h-10 w-10 object-contain rounded-lg bg-white p-0.5" />
            <div>
              <div className="font-bold text-sm">Panel de Control</div>
              <div className="text-xs opacity-60">{session.username} · {session.rol.toUpperCase()}</div>
            </div>
          </div>
          <button className="md:hidden text-[#94a3b8] hover:text-white text-xl leading-none" onClick={() => setSidebarOpen(false)}>✕</button>
        </div>
        <hr className="border-[#334155] mb-3" />

        {/* Búsqueda global */}
        <div className="relative mb-3">
          <input
            placeholder="🔍 Buscar CUIL o nombre..."
            className="w-full px-2 py-1.5 rounded-lg text-xs bg-[#263447] border border-[#334155] text-white placeholder-[#94a3b8] focus:outline-none focus:border-blue-400"
            value={globalQ}
            onChange={e => { setGlobalQ(e.target.value); setGlobalOpen(true); }}
            onFocus={() => setGlobalOpen(true)}
            onBlur={() => setTimeout(() => setGlobalOpen(false), 150)}
          />
          {globalOpen && globalQ.trim().length > 1 && (() => {
            const q = globalQ.toLowerCase();
            const hits = asociados.filter(a =>
              a.nombre_completo.toLowerCase().includes(q) || a.cuil.includes(q)
            ).slice(0, 8);
            return hits.length > 0 ? (
              <div className="absolute left-0 right-0 bg-white text-gray-800 rounded-lg shadow-xl border border-gray-200 z-50 mt-1 max-h-64 overflow-y-auto">
                {hits.map(a => (
                  <button key={a.cuil} type="button" className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 border-b border-gray-100 last:border-0"
                    onMouseDown={() => {
                      setGlobalQ(""); setGlobalOpen(false);
                      setSeccion("asociados"); setAsoTab("buscar");
                      setFiltro(a.cuil);
                    }}>
                    <div className="font-medium truncate">{a.nombre_completo}</div>
                    <div className="text-gray-400">{a.cuil}{a.nro_legajo ? ` · Leg. ${a.nro_legajo}` : ""}</div>
                  </button>
                ))}
              </div>
            ) : null;
          })()}
        </div>

        <nav className="flex-1 space-y-1">
          {SECCIONES.map(s => (
            <button key={s.id} onClick={() => { setSeccion(s.id); setMsg(null); setSidebarOpen(false); }}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${seccion === s.id ? "bg-[#334155] text-white" : "hover:bg-[#263447] text-[#e2e8f0]"}`}>
              {s.label}
            </button>
          ))}
        </nav>
        <hr className="border-[#334155] my-3" />
        <button onClick={logout} className="bg-red-500 hover:bg-red-600 text-white py-2 rounded-lg text-sm font-medium w-full">Cerrar Sesión</button>
      </aside>

      <main className="flex-1 p-4 md:p-6 overflow-auto">
        {/* Hamburger mobile */}
        <button
          className="md:hidden mb-4 p-2 rounded-lg bg-[#1e293b] text-white text-xl leading-none"
          onClick={() => setSidebarOpen(true)}
        >☰</button>
        <Alert msg={msg} />

        {/* ===== DASHBOARD ===== */}
        {seccion === "dashboard" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-6">🏠 Resumen General</h1>
            {!dash ? (
              <p className="text-gray-400 text-sm">Cargando datos...</p>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-white rounded-xl p-5 shadow border border-gray-100">
                    <div className="text-3xl font-bold text-blue-600">{dash.totalActivos}</div>
                    <div className="text-sm text-gray-500 mt-1">Asociados activos</div>
                  </div>
                  <div className={`bg-white rounded-xl p-5 shadow border ${dash.cuotasVencidas > 0 ? "border-red-200" : "border-gray-100"}`}>
                    <div className={`text-3xl font-bold ${dash.cuotasVencidas > 0 ? "text-red-600" : "text-amber-500"}`}>{dash.cuotasPendientes}</div>
                    <div className="text-sm text-gray-500 mt-1">Cuotas de préstamos pendientes</div>
                    {dash.cuotasVencidas > 0 && <div className="text-xs text-red-500 mt-1">⚠️ {dash.cuotasVencidas} vencidas sin descontar</div>}
                  </div>
                  <div className={`bg-white rounded-xl p-5 shadow border ${dash.sancionesVigentes > 0 ? "border-amber-200" : "border-gray-100"}`}>
                    <div className={`text-3xl font-bold ${dash.sancionesVigentes > 0 ? "text-amber-600" : "text-gray-700"}`}>{dash.sancionesVigentes}</div>
                    <div className="text-sm text-gray-500 mt-1">Sanciones vigentes</div>
                  </div>
                  <div className="bg-white rounded-xl p-5 shadow border border-gray-100">
                    <div className="text-3xl font-bold text-purple-600">{dash.inasistencias30}</div>
                    <div className="text-sm text-gray-500 mt-1">Inasistencias médicas últimos 30 días</div>
                  </div>
                </div>
                {/* Cumpleaños del mes */}
                {(() => {
                  const mesActual = new Date().getMonth() + 1;
                  const cumples = asociados
                    .filter(a => a.activo !== false && a.fecha_nacimiento)
                    .filter(a => {
                      const m = parseInt((a.fecha_nacimiento || "").split("-")[1] || "0");
                      return m === mesActual;
                    })
                    .sort((a, b) => {
                      const da = parseInt((a.fecha_nacimiento || "").split("-")[2] || "0");
                      const db = parseInt((b.fecha_nacimiento || "").split("-")[2] || "0");
                      return da - db;
                    });
                  if (cumples.length === 0) return null;
                  const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
                  return (
                    <div className="bg-white rounded-xl shadow border border-yellow-100 p-5 mb-6">
                      <h3 className="font-bold text-[#1e293b] mb-3">🎂 Cumpleaños en {meses[mesActual - 1]} ({cumples.length})</h3>
                      <div className="flex flex-wrap gap-2">
                        {cumples.map(a => {
                          const dia = (a.fecha_nacimiento || "").split("-")[2];
                          const hoy = new Date().getDate();
                          const esHoy = parseInt(dia) === hoy;
                          return (
                            <div key={a.cuil} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border ${esHoy ? "bg-yellow-50 border-yellow-300 font-semibold" : "bg-gray-50 border-gray-200"}`}>
                              {esHoy && "🎉 "}
                              <span>{a.nombre_completo}</span>
                              <span className="text-gray-400 text-xs">({dia}/{mesActual < 10 ? "0" + mesActual : mesActual})</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex gap-3 flex-wrap">
                  {([["asociados","👤 Asociados"],["prestamos","💰 Préstamos"],["sanciones","⚠️ Sanciones"],["inasistencias","🏥 Inasist. Médica"]] as [string,string][]).map(([id,label]) => (
                    <button key={id} onClick={() => setSeccion(id)}
                      className="bg-white border border-gray-200 hover:border-blue-300 text-sm font-medium px-4 py-2 rounded-lg shadow-sm transition-colors">
                      {label} →
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ===== ASOCIADOS ===== */}
        {seccion === "asociados" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">👤 Gestión de Asociados</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nuevo","➕ Nuevo"],["buscar","🔍 Buscar"],["lista","📋 Listado"],["import","📥 Importar"]].map(([id,label]) => (
                <button key={id} onClick={() => {
                  setAsoTab(id); setMsg(null); setEditAso(null);
                  if (id === "lista" || id === "buscar") {
                    fetch("/api/asociados?all=1&incluir_inactivos=1").then(r => r.json()).then(setTodosAsociados);
                  }
                }}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${asoTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>

            {asoTab === "nuevo" && (
              <Card>
                <h3 className="font-bold text-[#1e293b] mb-4">Nuevo Asociado</h3>
                <AsoForm sectores={sectores} categorias={categorias} inicial={{}} onSave={async d => { if (await guardarAsociado(d)) setAsoForm({}); }} />
              </Card>
            )}

            {asoTab === "buscar" && (
              <div>
                <div className="flex gap-2 mb-3 items-center flex-wrap">
                  <span className="text-sm font-medium text-gray-600">Estado:</span>
                  {([["activos","✅ Activos"],["bajas","🔴 Bajas"],["todos","📋 Todos"]] as const).map(([val, label]) => (
                    <button key={val} onClick={() => setFiltroEstado(val)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${filtroEstado === val ? "bg-[#1e293b] text-white border-[#1e293b]" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mb-4"><Input placeholder="Filtrar por nombre o CUIL..." value={filtro} onChange={e => setFiltro(e.target.value)} /></div>
                <div className="text-xs text-gray-500 mb-2">{filtrados.length} resultado(s)</div>
                <div className="bg-white rounded-xl shadow overflow-hidden mb-4">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr><th className="text-left px-4 py-3">Estado</th><th className="text-left px-4 py-3">Nombre</th><th className="px-4 py-3">CUIL</th><th className="px-4 py-3">Sector</th><th className="px-4 py-3"></th></tr></thead>
                    <tbody>
                      {filtrados.map(a => (
                        <tr key={a.cuil} className={`border-t border-gray-100 ${a.activo === false ? "bg-red-50" : ""}`}>
                          <td className="px-4 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${a.activo !== false ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                              {a.activo !== false ? "Activo" : "Baja"}
                            </span>
                          </td>
                          <td className="px-4 py-2 font-medium">{a.nombre_completo}</td>
                          <td className="px-4 py-2 text-center">{a.cuil}</td>
                          <td className="px-4 py-2 text-center">{a.sector || "-"}</td>
                          <td className="px-4 py-2 text-right flex gap-2 justify-end">
                            <button onClick={() => abrirLegajo(a.cuil)} className="text-green-600 hover:underline text-xs">📋 Ver legajo</button>
                            <button onClick={async () => { const r = await fetch(`/api/asociados?cuil=${a.cuil}`); const d = await r.json(); setEditAso(d); }}
                              className="text-blue-500 hover:underline text-xs">✏️ Editar</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {editAso && (
                  <Card>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-[#1e293b]">✏️ Editando: {editAso.nombre_completo}</h3>
                      <button onClick={() => setEditAso(null)} className="text-gray-400 hover:text-gray-600 text-sm">✖ Cancelar</button>
                    </div>
                    <AsoForm sectores={sectores} categorias={categorias} inicial={editAso} onSave={async d => { if (await guardarAsociado(d)) setEditAso(null); }} />
                  </Card>
                )}
              </div>
            )}

            {asoTab === "lista" && (() => {
              const listaFiltrada = todosAsociados.filter(a => {
                if (filtroEstado === "activos" && !a.activo) return false;
                if (filtroEstado === "bajas" && a.activo !== false) return false;
                return true;
              });
              return (
              <div>
                <div className="flex gap-2 mb-4 items-center flex-wrap">
                  <span className="text-sm font-medium text-gray-600">Estado:</span>
                  {([["activos","✅ Activos"],["bajas","🔴 Bajas"],["todos","📋 Todos"]] as const).map(([val, label]) => (
                    <button key={val} onClick={() => setFiltroEstado(val)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${filtroEstado === val ? "bg-[#1e293b] text-white border-[#1e293b]" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
                      {label}
                    </button>
                  ))}
                  <span className="text-xs text-gray-400 ml-2">{listaFiltrada.length} asociados</span>
                </div>
                <div className="bg-white rounded-xl shadow overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr>
                      {["Estado","CUIL","Nro Asoc.","Nro Legajo","Nombre","DNI","Domicilio","Localidad","Teléfono","Sector","Categoría","Est. Civil","Hijos","Ingreso","Salida",""].map(h => <th key={h} className="text-left px-3 py-3">{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {listaFiltrada.map(a => (
                        <tr key={a.cuil} className={`border-t border-gray-100 hover:bg-gray-50 ${a.activo === false ? "bg-red-50" : ""}`}>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${a.activo !== false ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                              {a.activo !== false ? "Activo" : "Baja"}
                            </span>
                          </td>
                          <td className="px-3 py-2">{a.cuil}</td>
                          <td className="px-3 py-2">{a.nro_asociado}</td>
                          <td className="px-3 py-2">{a.nro_legajo}</td>
                          <td className="px-3 py-2 font-medium">{a.nombre_completo}</td>
                          <td className="px-3 py-2">{a.dni}</td>
                          <td className="px-3 py-2">{a.domicilio}</td>
                          <td className="px-3 py-2">{a.localidad}</td>
                          <td className="px-3 py-2">{a.telefono}</td>
                          <td className="px-3 py-2">{a.sector}</td>
                          <td className="px-3 py-2">{a.categoria}</td>
                          <td className="px-3 py-2">{a.estado_civil || ""}</td>
                          <td className="px-3 py-2">{a.hijos ?? ""}</td>
                          <td className="px-3 py-2">{a.fecha_ingreso}</td>
                          <td className="px-3 py-2 text-red-500">{a.fecha_salida || ""}</td>
                          <td className="px-3 py-2"><button onClick={() => abrirLegajo(a.cuil)} className="text-green-600 hover:underline text-xs whitespace-nowrap">📋 Ver legajo</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  className="mt-3 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
                  onClick={async () => {
                    const XLSX = await import("xlsx");
                    const rows = listaFiltrada.map(a => ({
                      Estado: a.activo !== false ? "Activo" : "Baja",
                      CUIL: a.cuil,
                      Nro: a.nro_asociado || "",
                      Nombre: a.nombre_completo,
                      Sector: a.sector || "",
                      Categoria: a.categoria || "",
                      Ingreso: a.fecha_ingreso || "",
                      Salida: a.fecha_salida || "",
                    }));
                    const ws = XLSX.utils.json_to_sheet(rows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Asociados");
                    XLSX.writeFile(wb, "asociados.xlsx");
                  }}>📊 Descargar XLSX</button>
              </div>
              );
            })()}

            {asoTab === "import" && (
              <div className="space-y-4">
                <Card>
                  <h3 className="font-bold text-[#1e293b] mb-2">📥 Importar Maestro de Asociados</h3>
                  <p className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg mb-4">Soporta el archivo XLS exportado desde Onvio (Legajos) o cualquier Excel/CSV con columnas CUIL y Apellido y Nombre.</p>
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-400 transition-colors mb-4">
                    <input type="file" accept=".xls,.xlsx,.csv" onChange={e => setImportFile(e.target.files?.[0] || null)} className="hidden" id="import-file" />
                    <label htmlFor="import-file" className="cursor-pointer">
                      <div className="text-3xl mb-2">📂</div>
                      <div className="text-sm text-gray-500">{importFile ? importFile.name : "Seleccioná un archivo XLS, XLSX o CSV"}</div>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-sm mb-4 cursor-pointer">
                    <input type="checkbox" checked={sobreescribir} onChange={e => setSobreescribir(e.target.checked)} />
                    Sobreescribir datos existentes
                  </label>
                  <Btn onClick={importarMaestro} disabled={!importFile || importing} className="w-full justify-center">
                    {importing ? "Importando..." : "📤 Importar ahora"}
                  </Btn>
                </Card>
                <Card>
                  <h3 className="font-bold text-[#1e293b] mb-2">🔢 Cargar Números de Asociado</h3>
                  <p className="text-sm text-gray-500 mb-4">Actualiza el número de legajo (nro_asociado) de cada asociado usando el archivo asociados.json (CUIL → número).</p>
                  <Btn variant="secondary" onClick={async () => {
                    try {
                      const r = await fetch("/api/import-nros", { method: "POST" });
                      const d = await r.json();
                      if (!r.ok) { setMsg({ text: `Error: ${d.error || r.status}`, ok: false }); return; }
                      setMsg({ text: `✅ ${d.ok}/${d.total} números actualizados.${d.errores?.length ? ` (${d.errores.length} errores)` : ""}`, ok: true });
                      loadBase();
                    } catch (e) { setMsg({ text: `Error de red: ${e}`, ok: false }); }
                  }}>🔢 Cargar Números de Asociado</Btn>
                </Card>
                <Card>
                  <h3 className="font-bold text-[#1e293b] mb-2">👤 Crear / Blanquear Accesos al Portal</h3>
                  <p className="text-sm text-gray-500 mb-3">Crea o blanquea la clave (DNI) de los asociados seleccionados. Si no seleccionás ninguno, aplica a todos.</p>
                  <Input placeholder="Filtrar por nombre o CUIL..." value={accesosFilter} onChange={e => setAccesosFilter(e.target.value)} className="mb-2" />
                  <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto mb-3">
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 bg-gray-50">
                      <input type="checkbox" checked={accesosSel.size === asociados.length} onChange={e => setAccesosSel(e.target.checked ? new Set(asociados.map(a => a.cuil)) : new Set())} />
                      <span className="text-xs font-medium text-gray-500">Seleccionar todos ({accesosSel.size} seleccionados)</span>
                    </div>
                    {asociados.filter(a => !accesosFilter || a.nombre_completo.toLowerCase().includes(accesosFilter.toLowerCase()) || a.cuil.includes(accesosFilter)).map(a => (
                      <label key={a.cuil} className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-gray-50 cursor-pointer border-b border-gray-50">
                        <input type="checkbox" checked={accesosSel.has(a.cuil)} onChange={e => setAccesosSel(prev => { const s = new Set(prev); e.target.checked ? s.add(a.cuil) : s.delete(a.cuil); return s; })} />
                        <span className="font-medium">{a.nombre_completo}</span>
                        <span className="text-gray-400 text-xs ml-auto">{a.cuil}</span>
                        {!a.dni && <span className="text-amber-500 text-xs">sin DNI</span>}
                      </label>
                    ))}
                  </div>
                  <Btn variant="secondary" onClick={async () => {
                    try {
                      const cuils = accesosSel.size > 0 ? [...accesosSel] : null;
                      const body = cuils ? JSON.stringify({ cuils }) : undefined;
                      const r = await fetch("/api/import-usuarios", { method: "POST", headers: { "Content-Type": "application/json" }, body });
                      const d = await r.json();
                      if (!r.ok) { setMsg({ text: `Error: ${d.error || r.status}`, ok: false }); return; }
                      setMsg({ text: `✅ ${d.ok}/${d.total} accesos creados/blanqueados.${d.sinDni ? ` (${d.sinDni} sin DNI)` : ""}`, ok: true });
                      setAccesosSel(new Set());
                    } catch (e) { setMsg({ text: `Error de red: ${e}`, ok: false }); }
                  }}>👤 {accesosSel.size > 0 ? `Aplicar a ${accesosSel.size} seleccionados` : "Aplicar a todos"}</Btn>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ===== PRÉSTAMOS ===== */}
        {seccion === "prestamos" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">💰 Gestión de Préstamos</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nuevo","➕ Otorgar"],["editar","✏️ Editar Cuotas"],["reporte","📋 Reporte"]].map(([id,label]) => (
                <button key={id} onClick={() => setPreTab(id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${preTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>

            {preTab === "nuevo" && (
              <Card>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <AsoSearch asociados={asociados} value={preCuil} onChange={async cuil => {
                    setPreCuil(cuil);
                    setPreActivoAlerta(false);
                    if (cuil) {
                      const r = await fetch(`/api/prestamos?cuil=${cuil}`);
                      const d = await r.json();
                      const tieneActivo = (d as Prestamo[]).some(p => (p.prestamos_cuotas || []).some(c => c.estado === "Pendiente"));
                      setPreActivoAlerta(tieneActivo);
                    }
                  }} />
                  <div><Label>Fecha de otorgamiento</Label><Input type="date" value={preFecha} onChange={e => setPreFecha(e.target.value)} /></div>
                  <div><Label>Monto Total ($)</Label><Input type="text" inputMode="numeric" value={preMonto === 0 ? "" : preMonto.toLocaleString("es-AR")} onChange={e => { const raw = e.target.value.replace(/\./g, "").replace(/,/g, ""); const n = parseInt(raw, 10); setPreMonto(isNaN(n) ? 0 : n); }} placeholder="0" /></div>
                  <div><Label>Cantidad de cuotas</Label><Input type="number" min={1} max={60} value={preCuotas} onChange={e => setPreCuotas(Number(e.target.value))} /></div>
                </div>
                {preActivoAlerta && <div className="bg-amber-50 border border-amber-300 text-amber-700 p-3 rounded-lg text-sm mb-4">⚠️ <b>Este asociado ya tiene un préstamo con cuotas pendientes.</b> Verificá antes de otorgar uno nuevo.</div>}
                {preMonto > 0 && <div className="bg-blue-50 text-blue-700 p-3 rounded-lg text-sm mb-4">💡 Monto por cuota: <b>${fmt(Math.round(preMonto / preCuotas * 100) / 100)}</b></div>}
                <h4 className="font-semibold text-sm mb-2">Fechas de vencimiento:</h4>
                <div className="grid grid-cols-4 gap-2 mb-4">
                  {preFechasVto.map((f, i) => (
                    <div key={i}>
                      <Label>Cuota {i + 1}</Label>
                      <Input type="date" value={f} onChange={e => { const arr = [...preFechasVto]; arr[i] = e.target.value; setPreFechasVto(arr); }} />
                    </div>
                  ))}
                </div>
                <Btn onClick={async () => {
                  await fetch("/api/prestamos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil: preCuil, monto_total: preMonto, cantidad_cuotas: preCuotas, fecha_otorgamiento: preFecha, fechas_vencimientos: preFechasVto }) });
                  setMsg({ text: "Préstamo registrado correctamente.", ok: true });
                }}>✅ Confirmar Préstamo</Btn>
              </Card>
            )}

            {preTab === "editar" && (
              <Card>
                <div className="mb-4">
                  <AsoSearch asociados={asociados} value={preEditCuil} onChange={async cuil => {
                    setPreEditCuil(cuil);
                    const r = await fetch(`/api/prestamos?cuil=${cuil}`);
                    const d = await r.json();
                    setPrestamos(d);
                    const ed: Record<number, { fecha: string; estado: string }> = {};
                    d.forEach((p: Prestamo) => p.prestamos_cuotas?.forEach(c => { ed[c.id!] = { fecha: c.fecha_vencimiento, estado: c.estado }; }));
                    setCuotasEdit(ed);
                  }} label="Asociado" />
                </div>
                {prestamos.map(p => (
                  <div key={p.id} className="border border-gray-200 rounded-xl p-4 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-bold">Préstamo #{p.id} — {p.fecha_otorgamiento} | ${fmt(p.monto_total)}</div>
                      <Btn variant="danger" className="text-xs py-1 px-2" onClick={async () => {
                        if (!confirm(`¿Eliminar el préstamo #${p.id} y todas sus cuotas? Esta acción no se puede deshacer.`)) return;
                        await fetch("/api/prestamos", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
                        setPrestamos(prev => prev.filter(x => x.id !== p.id));
                        setMsg({ text: `Préstamo #${p.id} eliminado.`, ok: true });
                      }}>🗑️ Eliminar préstamo</Btn>
                    </div>
                    {(p.prestamos_cuotas || []).map(c => (
                      <div key={c.id} className="grid grid-cols-5 gap-2 items-center mb-2">
                        <span className="text-sm">Cuota {c.numero_cuota} — ${fmt(c.monto_cuota)}</span>
                        <Input type="date" value={cuotasEdit[c.id!]?.fecha || c.fecha_vencimiento} onChange={e => setCuotasEdit(prev => ({ ...prev, [c.id!]: { ...prev[c.id!], fecha: e.target.value } }))} />
                        <Select value={cuotasEdit[c.id!]?.estado || c.estado} onChange={e => setCuotasEdit(prev => ({ ...prev, [c.id!]: { ...prev[c.id!], estado: e.target.value } }))}>
                          {["Pendiente","Descontada","Pausada"].map(s => <option key={s}>{s}</option>)}
                        </Select>
                        <Btn variant="secondary" onClick={async () => {
                          const ed = cuotasEdit[c.id!];
                          await fetch("/api/prestamos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, fecha_vencimiento: ed.fecha, estado: ed.estado }) });
                          setMsg({ text: `Cuota ${c.numero_cuota} actualizada.`, ok: true });
                        }}>💾</Btn>
                      </div>
                    ))}
                  </div>
                ))}
              </Card>
            )}

            {preTab === "reporte" && (
              <div className="space-y-4">
                {/* Historial por asociado */}
                <Card>
                  <h3 className="font-bold text-sm mb-3">Historial por Asociado</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div className="md:col-span-2"><AsoSearch asociados={asociados} value={preRepCuil} onChange={cuil => { setPreRepCuil(cuil); setPreRepData([]); }} label="Asociado" /></div>
                    <div className="flex items-end">
                      <Btn disabled={!preRepCuil || preRepLoading} onClick={async () => {
                        setPreRepLoading(true);
                        const r = await fetch(`/api/prestamos?cuil=${preRepCuil}`);
                        setPreRepData(await r.json());
                        setPreRepLoading(false);
                      }}>{preRepLoading ? "Buscando..." : "🔍 Ver historial"}</Btn>
                    </div>
                  </div>
                  {preRepData.length > 0 && (
                    <div>
                      <div className="overflow-x-auto mb-3">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 text-gray-600"><tr>{["Legajo","Nombre","Otorgamiento","Monto Total","Cuota N°","Monto Cuota","Vencimiento","Estado"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr></thead>
                          <tbody>
                            {preRepData.flatMap(p => (p.prestamos_cuotas || []).map(c => (
                              <tr key={`${p.id}-${c.id}`} className="border-t border-gray-100">
                                <td className="px-3 py-1.5">{(p.maestro_asociados as { nro_asociado?: string })?.nro_asociado || "-"}</td>
                                <td className="px-3 py-1.5">{p.maestro_asociados?.nombre_completo}</td>
                                <td className="px-3 py-1.5">{p.fecha_otorgamiento}</td>
                                <td className="px-3 py-1.5">${fmt(p.monto_total)}</td>
                                <td className="px-3 py-1.5 text-center">{c.numero_cuota}</td>
                                <td className="px-3 py-1.5">${fmt(c.monto_cuota)}</td>
                                <td className="px-3 py-1.5">{c.fecha_vencimiento}</td>
                                <td className="px-3 py-1.5"><span className={`px-2 py-0.5 rounded text-xs ${c.estado === "Descontada" ? "bg-green-100 text-green-700" : c.estado === "Pausada" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>{c.estado}</span></td>
                              </tr>
                            )))}
                          </tbody>
                        </table>
                      </div>
                      <Btn variant="secondary" onClick={async () => {
                        const XLSX = await import("xlsx");
                        const fechas = [...new Set(preRepData.flatMap(p => (p.prestamos_cuotas || []).map(c => c.fecha_vencimiento)))].sort();
                        const rows = preRepData.map(p => {
                          const row: Record<string, string | number> = {
                            "Nº LEGAJO": (p.maestro_asociados as { nro_legajo?: string })?.nro_legajo || (p.maestro_asociados as { nro_asociado?: string })?.nro_asociado || "",
                            "NOMBRE": p.maestro_asociados?.nombre_completo || "",
                            "CODIGO": "0409",
                          };
                          fechas.forEach(f => {
                            const cuota = (p.prestamos_cuotas || []).find(c => c.fecha_vencimiento === f);
                            row[f] = cuota ? cuota.monto_cuota : "";
                          });
                          return row;
                        });
                        const ws = XLSX.utils.json_to_sheet(rows);
                        const wb = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(wb, ws, "Préstamos");
                        XLSX.writeFile(wb, `prestamos_${preRepCuil}.xlsx`);
                      }}>📊 Exportar XLSX</Btn>
                    </div>
                  )}
                </Card>

                {/* Reporte por fechas */}
                <Card>
                  <h3 className="font-bold text-sm mb-3">Reporte por Fechas</h3>
                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div><Label>Otorgamiento Desde</Label><Input type="date" value={preRepDesde} onChange={e => setPreRepDesde(e.target.value)} /></div>
                    <div><Label>Otorgamiento Hasta</Label><Input type="date" value={preRepHasta} onChange={e => setPreRepHasta(e.target.value)} /></div>
                    <div><Label>Vencimiento Desde</Label><Input type="date" value={preRepVtoDesde} onChange={e => setPreRepVtoDesde(e.target.value)} /></div>
                    <div><Label>Vencimiento Hasta</Label><Input type="date" value={preRepVtoHasta} onChange={e => setPreRepVtoHasta(e.target.value)} /></div>
                  </div>
                  <div className="flex gap-2">
                    <Btn disabled={preRepLoading} onClick={async () => {
                      setPreRepLoading(true);
                      const params = new URLSearchParams({ reporte: "1" });
                      if (preRepDesde) params.set("fecha_desde", preRepDesde);
                      if (preRepHasta) params.set("fecha_hasta", preRepHasta);
                      if (preRepVtoDesde) params.set("vto_desde", preRepVtoDesde);
                      if (preRepVtoHasta) params.set("vto_hasta", preRepVtoHasta);
                      const r = await fetch(`/api/prestamos?${params}`);
                      const d: Prestamo[] = await r.json();
                      if (!d.length) { setMsg({ text: "Sin resultados con esos filtros.", ok: false }); setPreRepLoading(false); return; }
                      const XLSX = await import("xlsx");
                      const fechas = [...new Set(d.flatMap(p => (p.prestamos_cuotas || []).map(c => c.fecha_vencimiento)))].sort();
                      const rows = d.map(p => {
                        const row: Record<string, string | number> = {
                          "Nº LEGAJO": (p.maestro_asociados as { nro_legajo?: string })?.nro_legajo || (p.maestro_asociados as { nro_asociado?: string })?.nro_asociado || "",
                          "NOMBRE": p.maestro_asociados?.nombre_completo || "",
                          "CODIGO": "0409",
                        };
                        fechas.forEach(f => {
                          const cuota = (p.prestamos_cuotas || []).find(c => c.fecha_vencimiento === f);
                          row[f] = cuota ? cuota.monto_cuota : "";
                        });
                        return row;
                      });
                      const ws = XLSX.utils.json_to_sheet(rows);
                      const wb = XLSX.utils.book_new();
                      XLSX.utils.book_append_sheet(wb, ws, "Préstamos");
                      XLSX.writeFile(wb, "prestamos_reporte.xlsx");
                      setPreRepLoading(false);
                    }}>{preRepLoading ? "Generando..." : "📊 Exportar XLSX"}</Btn>
                  </div>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ===== ANTICIPOS ===== */}
        {seccion === "anticipos" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">⏩ Gestión de Anticipos</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nuevo","➕ Registrar"],["editar","✏️ Editar Anticipo"],["reporte","📋 Reporte"]].map(([id,label]) => (
                <button key={id} onClick={() => setAntTab(id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${antTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>

            {antTab === "nuevo" && (
              <Card>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <AsoSearch asociados={asociados} value={antCuil} onChange={cuil => setAntCuil(cuil)} />
                  <div><Label>Fecha de Pago</Label><Input type="date" value={antFecha} onChange={e => setAntFecha(e.target.value)} /></div>
                  <div><Label>Monto ($)</Label><Input type="text" inputMode="numeric" value={antMonto === 0 ? "" : antMonto.toLocaleString("es-AR")} onChange={e => { const raw = e.target.value.replace(/\./g, "").replace(/,/g, ""); const n = parseInt(raw, 10); setAntMonto(isNaN(n) ? 0 : n); }} placeholder="0" /></div>
                  <div><Label>Observaciones (opcional)</Label><Input value={antObs} onChange={e => setAntObs(e.target.value)} /></div>
                </div>
                <Btn disabled={!antCuil || antMonto <= 0} onClick={async () => {
                  await fetch("/api/anticipos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil: antCuil, monto: antMonto, fecha_solicitud: antFecha, observaciones: antObs }) });
                  setAntCuil(""); setAntMonto(0); setAntObs("");
                  setMsg({ text: "Anticipo registrado correctamente.", ok: true });
                }}>✅ Confirmar Anticipo</Btn>
              </Card>
            )}

            {antTab === "editar" && (
              <Card>
                <div className="mb-4">
                  <AsoSearch asociados={asociados} value={antEditCuil} onChange={async cuil => {
                    setAntEditCuil(cuil);
                    const r = await fetch(`/api/anticipos?cuil=${cuil}`);
                    const d = await r.json();
                    setAnticipos(d);
                    const ed: Record<number, { monto: number; fecha: string; estado: string; obs: string }> = {};
                    d.forEach((a: typeof anticipos[0]) => { ed[a.id] = { monto: a.monto, fecha: a.fecha_solicitud, estado: a.estado, obs: a.observaciones || "" }; });
                    setAntEditData(ed);
                  }} label="Asociado" />
                </div>
                {anticipos.map(a => (
                  <div key={a.id} className="border border-gray-200 rounded-xl p-4 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-bold">Anticipo #{a.id} — {a.fecha_solicitud} | ${fmt(a.monto)}</div>
                      <Btn variant="danger" className="text-xs py-1 px-2" onClick={async () => {
                        if (!confirm(`¿Eliminar el anticipo #${a.id}?`)) return;
                        await fetch("/api/anticipos", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id }) });
                        setAnticipos(prev => prev.filter(x => x.id !== a.id));
                        setMsg({ text: `Anticipo #${a.id} eliminado.`, ok: true });
                      }}>🗑️ Eliminar</Btn>
                    </div>
                    <div className="grid grid-cols-4 gap-2 items-end">
                      <div><Label>Monto</Label><Input type="number" value={antEditData[a.id]?.monto ?? a.monto} onChange={e => setAntEditData(prev => ({ ...prev, [a.id]: { ...prev[a.id], monto: Number(e.target.value) } }))} /></div>
                      <div><Label>Fecha de Pago</Label><Input type="date" value={antEditData[a.id]?.fecha ?? a.fecha_solicitud} onChange={e => setAntEditData(prev => ({ ...prev, [a.id]: { ...prev[a.id], fecha: e.target.value } }))} /></div>
                      <div><Label>Estado</Label>
                        <Select value={antEditData[a.id]?.estado ?? a.estado} onChange={e => setAntEditData(prev => ({ ...prev, [a.id]: { ...prev[a.id], estado: e.target.value } }))}>
                          {["Pendiente","Descontado"].map(s => <option key={s}>{s}</option>)}
                        </Select>
                      </div>
                      <div><Label>Observaciones</Label><Input value={antEditData[a.id]?.obs ?? (a.observaciones || "")} onChange={e => setAntEditData(prev => ({ ...prev, [a.id]: { ...prev[a.id], obs: e.target.value } }))} /></div>
                    </div>
                    <Btn variant="secondary" className="mt-2" onClick={async () => {
                      const ed = antEditData[a.id];
                      await fetch("/api/anticipos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, monto: ed.monto, fecha_solicitud: ed.fecha, estado: ed.estado, observaciones: ed.obs }) });
                      setMsg({ text: `Anticipo #${a.id} actualizado.`, ok: true });
                    }}>💾 Guardar cambios</Btn>
                  </div>
                ))}
                {anticipos.length === 0 && antEditCuil && <p className="text-sm text-gray-400">Sin anticipos registrados para este asociado.</p>}
              </Card>
            )}

            {antTab === "reporte" && (
              <div className="space-y-4">
                <Card>
                  <h3 className="font-bold text-sm mb-3">Historial por Asociado</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div className="md:col-span-2"><AsoSearch asociados={asociados} value={antRepCuil} onChange={cuil => { setAntRepCuil(cuil); setAntRepData([]); }} label="Asociado" /></div>
                    <div className="flex items-end">
                      <Btn disabled={!antRepCuil || antRepLoading} onClick={async () => {
                        setAntRepLoading(true);
                        const r = await fetch(`/api/anticipos?cuil=${antRepCuil}`);
                        setAntRepData(await r.json());
                        setAntRepLoading(false);
                      }}>{antRepLoading ? "Buscando..." : "🔍 Ver historial"}</Btn>
                    </div>
                  </div>
                  {antRepData.length > 0 && (
                    <div>
                      <div className="overflow-x-auto mb-3">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 text-gray-600"><tr>{["Legajo","Nombre","Fecha","Monto","Estado","Observaciones"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr></thead>
                          <tbody>
                            {antRepData.map(a => (
                              <tr key={a.id} className="border-t border-gray-100">
                                <td className="px-3 py-1.5">{a.maestro_asociados?.nro_legajo || a.maestro_asociados?.nro_asociado || "-"}</td>
                                <td className="px-3 py-1.5">{a.maestro_asociados?.nombre_completo}</td>
                                <td className="px-3 py-1.5">{a.fecha_solicitud}</td>
                                <td className="px-3 py-1.5">${fmt(a.monto)}</td>
                                <td className="px-3 py-1.5"><span className={`px-2 py-0.5 rounded text-xs ${a.estado === "Descontado" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"}`}>{a.estado}</span></td>
                                <td className="px-3 py-1.5 text-gray-500">{a.observaciones || "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <Btn variant="secondary" onClick={async () => {
                        const XLSX = await import("xlsx");
                        const rows = antRepData.map(a => ({
                          "Nº LEGAJO": a.maestro_asociados?.nro_legajo || a.maestro_asociados?.nro_asociado || "",
                          "NOMBRE": a.maestro_asociados?.nombre_completo || "",
                          "CODIGO": "0408",
                          "FECHA": a.fecha_solicitud,
                          "MONTO": a.monto,
                          "ESTADO": a.estado,
                          "OBSERVACIONES": a.observaciones || "",
                        }));
                        const ws = XLSX.utils.json_to_sheet(rows);
                        const wb = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(wb, ws, "Anticipos");
                        XLSX.writeFile(wb, `anticipos_${antRepCuil}.xlsx`);
                      }}>📊 Exportar XLSX</Btn>
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="font-bold text-sm mb-3">Reporte por Fechas</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                    <div><Label>Desde</Label><Input type="date" value={antRepDesde} onChange={e => { setAntRepDesde(e.target.value); setAntRepData([]); setAntRepEdit({}); }} /></div>
                    <div><Label>Hasta</Label><Input type="date" value={antRepHasta} onChange={e => { setAntRepHasta(e.target.value); setAntRepData([]); setAntRepEdit({}); }} /></div>
                    <div className="relative">
                      <Label>Sector (opcional)</Label>
                      <button type="button" onClick={() => setAntRepSectorOpen(o => !o)} className="w-full text-left px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
                        {antRepSectoresAll ? "— Todos los sectores —" : antRepSectores.length === 0 ? "— Ningún sector seleccionado —" : antRepSectores.length === 1 ? antRepSectores[0] : `${antRepSectores.length} sectores seleccionados`}
                      </button>
                      {antRepSectorOpen && (() => {
                        const antSectorList = [...new Set(asociados.filter(a => a.sector).map(a => a.sector!))].sort();
                        return (
                          <div className="absolute z-10 mt-1 w-full max-h-64 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg p-2">
                            <label className="flex items-center gap-2 px-2 py-1.5 text-sm border-b border-gray-100 mb-1 font-medium">
                              <input type="checkbox" checked={antRepSectoresAll} onChange={e => {
                                setAntRepSectoresAll(e.target.checked);
                                setAntRepSectores(e.target.checked ? [] : antSectorList);
                                setAntRepData([]); setAntRepEdit({});
                              }} />
                              Todos los sectores
                            </label>
                            {antSectorList.map(s => (
                              <label key={s} className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-gray-50 rounded">
                                <input
                                  type="checkbox"
                                  checked={antRepSectoresAll || antRepSectores.includes(s)}
                                  onChange={e => {
                                    if (antRepSectoresAll) {
                                      setAntRepSectoresAll(false);
                                      setAntRepSectores(antSectorList.filter(x => x !== s));
                                    } else {
                                      setAntRepSectores(prev => e.target.checked ? [...prev, s] : prev.filter(x => x !== s));
                                    }
                                    setAntRepData([]); setAntRepEdit({});
                                  }}
                                />
                                {s}
                              </label>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                  <Btn disabled={antRepLoading} onClick={async () => {
                    setAntRepSectorOpen(false);
                    setAntRepLoading(true);
                    const params = new URLSearchParams({ reporte: "1" });
                    if (antRepDesde) params.set("fecha_desde", antRepDesde);
                    if (antRepHasta) params.set("fecha_hasta", antRepHasta);
                    const r = await fetch(`/api/anticipos?${params}`);
                    let d: typeof anticipos = await r.json();
                    if (!antRepSectoresAll) d = d.filter(a => antRepSectores.includes((a.maestro_asociados as { sector?: string } | undefined)?.sector || ""));
                    if (!d.length) { setMsg({ text: "Sin resultados con esos filtros.", ok: false }); setAntRepLoading(false); return; }
                    setAntRepData(d);
                    const edits: Record<number, string> = {};
                    d.forEach(a => { edits[a.id] = a.estado; });
                    setAntRepEdit(edits);
                    setAntRepLoading(false);
                  }}>{antRepLoading ? "Buscando..." : "🔍 Buscar"}</Btn>

                  {antRepData.length > 0 && (
                    <div className="mt-4">
                      <div className="overflow-x-auto mb-3">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 text-gray-600">
                            <tr>{["Legajo","Nombre","Sector","Fecha","Monto","Estado",""].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                          </thead>
                          <tbody>
                            {antRepData.map(a => (
                              <tr key={a.id} className="border-t border-gray-100">
                                <td className="px-3 py-1.5">{a.maestro_asociados?.nro_legajo || a.maestro_asociados?.nro_asociado || "-"}</td>
                                <td className="px-3 py-1.5">{a.maestro_asociados?.nombre_completo}</td>
                                <td className="px-3 py-1.5 text-gray-500">{(a.maestro_asociados as { sector?: string } | undefined)?.sector || "-"}</td>
                                <td className="px-3 py-1.5">{a.fecha_solicitud}</td>
                                <td className="px-3 py-1.5">${fmt(a.monto)}</td>
                                <td className="px-3 py-1.5">
                                  <Select value={antRepEdit[a.id] ?? a.estado} onChange={e => setAntRepEdit(prev => ({ ...prev, [a.id]: e.target.value }))}>
                                    {["Pendiente","Descontado"].map(s => <option key={s}>{s}</option>)}
                                  </Select>
                                </td>
                                <td className="px-3 py-1.5">
                                  <Btn variant="secondary" onClick={async () => {
                                    const nuevoEstado = antRepEdit[a.id] ?? a.estado;
                                    await fetch("/api/anticipos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, monto: a.monto, fecha_solicitud: a.fecha_solicitud, estado: nuevoEstado, observaciones: a.observaciones }) });
                                    setAntRepData(prev => prev.map(x => x.id === a.id ? { ...x, estado: nuevoEstado } : x));
                                    setMsg({ text: "Estado actualizado.", ok: true });
                                  }}>💾</Btn>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Btn variant="secondary" onClick={async () => {
                          const pendientes = antRepData.filter(a => (antRepEdit[a.id] ?? a.estado) === "Pendiente");
                          if (!pendientes.length) { setMsg({ text: "No hay pendientes para marcar.", ok: false }); return; }
                          if (!confirm(`¿Marcar ${pendientes.length} anticipo(s) como Descontado?`)) return;
                          await Promise.all(pendientes.map(a => fetch("/api/anticipos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, monto: a.monto, fecha_solicitud: a.fecha_solicitud, estado: "Descontado", observaciones: a.observaciones }) })));
                          const newEdit = { ...antRepEdit };
                          pendientes.forEach(a => { newEdit[a.id] = "Descontado"; });
                          setAntRepEdit(newEdit);
                          setAntRepData(prev => prev.map(a => pendientes.find(p => p.id === a.id) ? { ...a, estado: "Descontado" } : a));
                          setMsg({ text: `${pendientes.length} anticipos marcados como Descontado.`, ok: true });
                        }}>✅ Marcar todos como Descontado</Btn>
                        <Btn variant="secondary" onClick={async () => {
                          const XLSX = await import("xlsx");
                          const rows = antRepData.map(a => ({
                            "Nº LEGAJO": a.maestro_asociados?.nro_legajo || a.maestro_asociados?.nro_asociado || "",
                            "NOMBRE": a.maestro_asociados?.nombre_completo || "",
                            "SECTOR": (a.maestro_asociados as { sector?: string } | undefined)?.sector || "",
                            "CODIGO": "0408",
                            "FECHA": a.fecha_solicitud,
                            "MONTO": a.monto,
                            "ESTADO": antRepEdit[a.id] ?? a.estado,
                            "OBSERVACIONES": a.observaciones || "",
                          }));
                          const ws = XLSX.utils.json_to_sheet(rows);
                          const wb = XLSX.utils.book_new();
                          XLSX.utils.book_append_sheet(wb, ws, "Anticipos");
                          const sufSector = antRepSectores.length === 1 ? `_${antRepSectores[0].replace(/\s+/g, "_")}` : "";
                          XLSX.writeFile(wb, `anticipos${sufSector}_reporte.xlsx`);
                        }}>📊 Exportar XLSX</Btn>
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ===== SANCIONES ===== */}
        {seccion === "sanciones" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">⚠️ Gestión de Sanciones</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nueva","➕ Registrar"],["reporte","📋 Reporte"]].map(([id,label]) => (
                <button key={id} onClick={() => setSanTab(id)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${sanTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>
            {sanTab === "nueva" && (
              <Card>
                <div className="space-y-4">
                  <AsoSearch asociados={asociados} value={sanCuil} onChange={setSanCuil} label="Asociado sancionado" />
                  <div><Label>Tipo de medida</Label>
                    <Select value={sanTipo} onChange={e => setSanTipo(e.target.value)}>
                      {["Apercibimiento","Suspensión"].map(t => <option key={t}>{t}</option>)}
                    </Select>
                  </div>
                  {sanTipo === "Apercibimiento" ? (
                    <div><Label>Fecha de sanción</Label><Input type="date" value={sanFechaSancion} onChange={e => setSanFechaSancion(e.target.value)} /></div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div><Label>Fecha Desde</Label><Input type="date" value={sanDesde} onChange={e => setSanDesde(e.target.value)} /></div>
                      <div><Label>Fecha Hasta</Label><Input type="date" value={sanHasta} onChange={e => setSanHasta(e.target.value)} /></div>
                    </div>
                  )}
                  <div><Label>Motivo</Label><textarea className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none" rows={3} value={sanMotivo} onChange={e => setSanMotivo(e.target.value)} /></div>
                  <Btn onClick={async () => {
                    if (!sanMotivo) { setMsg({ text: "Ingresá el motivo.", ok: false }); return; }
                    await fetch("/api/sanciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil: sanCuil, tipo: sanTipo, fecha_desde: sanDesde, fecha_hasta: sanHasta, fecha_sancion: sanFechaSancion, motivo: sanMotivo }) });
                    setMsg({ text: "Sanción registrada correctamente.", ok: true }); setSanMotivo("");
                  }}>📝 Registrar Sanción</Btn>
                </div>
              </Card>
            )}
            {sanTab === "reporte" && (
              <div>
                <Card>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div><AsoSearch asociados={asociados} value={sanRepCuil} onChange={setSanRepCuil} label="Filtrar asociado" /></div>
                    <div><Label>Desde</Label><Input type="date" value={sanRepDesde} onChange={e => setSanRepDesde(e.target.value)} /></div>
                    <div><Label>Hasta</Label><Input type="date" value={sanRepHasta} onChange={e => setSanRepHasta(e.target.value)} /></div>
                  </div>
                  <Btn variant="secondary" onClick={async () => {
                    const p = new URLSearchParams({ reporte: "1" });
                    if (sanRepCuil) p.set("cuil_filtro", sanRepCuil);
                    if (sanRepDesde) p.set("desde", sanRepDesde);
                    if (sanRepHasta) p.set("hasta", sanRepHasta);
                    const r = await fetch(`/api/sanciones?${p}`);
                    setSanReporte(await r.json());
                  }}>🔍 Buscar</Btn>
                </Card>
                <div className="bg-white rounded-xl shadow overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr>{["Legajo","CUIL","Nombre","Tipo","Fecha","Motivo",""].map(h => <th key={h} className="text-left px-3 py-3">{h}</th>)}</tr></thead>
                    <tbody>
                      {sanReporte.map(s => {
                        const aso = asociados.find(a => a.cuil === s.cuil_asociado);
                        const editing = sanEditId === s.id;
                        return (
                          <tr key={s.id} className="border-t border-gray-100">
                            {editing ? (
                              <>
                                <td className="px-3 py-2" colSpan={2}>{s.maestro_asociados?.nro_legajo || aso?.nro_legajo || "-"}</td>
                                <td className="px-3 py-2">{s.maestro_asociados?.nombre_completo}</td>
                                <td className="px-3 py-2">
                                  <Select value={sanEditData.tipo} onChange={e => setSanEditData(d => ({ ...d, tipo: e.target.value }))}>
                                    {["Apercibimiento","Suspensión"].map(t => <option key={t}>{t}</option>)}
                                  </Select>
                                </td>
                                <td className="px-3 py-2">
                                  {sanEditData.tipo === "Suspensión" ? (
                                    <div className="flex gap-1">
                                      <Input type="date" value={sanEditData.fecha_desde} onChange={e => setSanEditData(d => ({ ...d, fecha_desde: e.target.value }))} />
                                      <Input type="date" value={sanEditData.fecha_hasta} onChange={e => setSanEditData(d => ({ ...d, fecha_hasta: e.target.value }))} />
                                    </div>
                                  ) : (
                                    <Input type="date" value={sanEditData.fecha_desde} onChange={e => setSanEditData(d => ({ ...d, fecha_desde: e.target.value, fecha_hasta: e.target.value }))} />
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <Input value={sanEditData.motivo} onChange={e => setSanEditData(d => ({ ...d, motivo: e.target.value }))} />
                                </td>
                                <td className="px-3 py-2 flex gap-1">
                                  <Btn onClick={async () => {
                                    await fetch("/api/sanciones", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: s.id, tipo: sanEditData.tipo, fecha_desde: sanEditData.fecha_desde, fecha_hasta: sanEditData.fecha_hasta, fecha_sancion: sanEditData.fecha_desde, motivo: sanEditData.motivo }) });
                                    setSanEditId(null);
                                    const p = new URLSearchParams({ reporte: "1" });
                                    if (sanRepCuil) p.set("cuil_filtro", sanRepCuil);
                                    if (sanRepDesde) p.set("desde", sanRepDesde);
                                    if (sanRepHasta) p.set("hasta", sanRepHasta);
                                    setSanReporte(await (await fetch(`/api/sanciones?${p}`)).json());
                                    setMsg({ text: "Sanción actualizada.", ok: true });
                                  }}>💾</Btn>
                                  <Btn variant="secondary" onClick={() => setSanEditId(null)}>✕</Btn>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2">{s.maestro_asociados?.nro_legajo || aso?.nro_legajo || aso?.nro_asociado || "-"}</td>
                                <td className="px-3 py-2">{s.cuil_asociado}</td>
                                <td className="px-3 py-2">{s.maestro_asociados?.nombre_completo}</td>
                                <td className="px-3 py-2">{s.tipo}</td>
                                <td className="px-3 py-2">{s.tipo === "Suspensión" ? `${s.fecha_desde} → ${s.fecha_hasta}` : s.fecha_desde}</td>
                                <td className="px-3 py-2">{s.motivo}</td>
                                <td className="px-3 py-2 flex gap-1">
                                  <Btn variant="secondary" onClick={() => { setSanEditId(s.id); setSanEditData({ tipo: s.tipo, fecha_desde: s.fecha_desde, fecha_hasta: s.fecha_hasta, motivo: s.motivo }); }}>✏️</Btn>
                                  <Btn variant="danger" onClick={async () => {
                                    if (!confirm("¿Eliminar esta sanción?")) return;
                                    await fetch("/api/sanciones", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: s.id }) });
                                    setSanReporte(prev => prev.filter(x => x.id !== s.id));
                                    setMsg({ text: "Sanción eliminada.", ok: true });
                                  }}>🗑️</Btn>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {sanReporte.length > 0 && (
                  <Btn variant="secondary" className="mt-3" onClick={async () => {
                    const XLSX = await import("xlsx");
                    const rows = sanReporte.map(s => ({
                      Legajo: s.maestro_asociados?.nro_legajo || asociados.find(a => a.cuil === s.cuil_asociado)?.nro_legajo || "",
                      CUIL: s.cuil_asociado,
                      Nombre: s.maestro_asociados?.nombre_completo || "",
                      Tipo: s.tipo,
                      Fecha: s.tipo === "Suspensión" ? `${s.fecha_desde} → ${s.fecha_hasta}` : s.fecha_desde,
                      Motivo: s.motivo,
                    }));
                    const ws = XLSX.utils.json_to_sheet(rows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Sanciones");
                    XLSX.writeFile(wb, "sanciones.xlsx");
                  }}>📊 Exportar XLSX</Btn>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== CAPACITACIONES ===== */}
        {seccion === "capacitaciones" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">🎓 Capacitaciones</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nueva","➕ Registrar"],["reporte","📋 Reporte"]].map(([id,label]) => (
                <button key={id} onClick={() => setCapTab(id)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${capTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>
            {capTab === "nueva" && (
              <Card>
                <div className="space-y-4">
                  <AsoSearch asociados={asociados} value={capCuil} onChange={setCapCuil} label="Asociado" />
                  <div><Label>Título / Descripción de la capacitación</Label><Input value={capTitulo} onChange={e => setCapTitulo(e.target.value)} placeholder="Ej: Seguridad e Higiene, Primeros Auxilios..." /></div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div><Label>Fecha</Label><Input type="date" value={capFecha} onChange={e => setCapFecha(e.target.value)} /></div>
                    <div><Label>Duración (hs)</Label><Input type="number" min={0} step={0.5} value={capDuracion} onChange={e => setCapDuracion(e.target.value)} placeholder="Ej: 8" /></div>
                    <div><Label>Resultado</Label>
                      <Select value={capResultado} onChange={e => setCapResultado(e.target.value)}>
                        {["Aprobado","Desaprobado","Asistió","No asistió"].map(t => <option key={t}>{t}</option>)}
                      </Select>
                    </div>
                  </div>
                  <div><Label>Observaciones</Label><textarea className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none" rows={3} value={capObs} onChange={e => setCapObs(e.target.value)} /></div>
                  <Btn onClick={async () => {
                    if (!capTitulo) { setMsg({ text: "Ingresá el título de la capacitación.", ok: false }); return; }
                    if (!capCuil) { setMsg({ text: "Seleccioná un asociado.", ok: false }); return; }
                    await fetch("/api/capacitaciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil: capCuil, titulo: capTitulo, fecha: capFecha, duracion_hs: capDuracion ? parseFloat(capDuracion) : null, resultado: capResultado, observaciones: capObs }) });
                    setMsg({ text: "Capacitación registrada correctamente.", ok: true }); setCapTitulo(""); setCapObs(""); setCapDuracion("");
                  }}>📝 Registrar Capacitación</Btn>
                </div>
              </Card>
            )}
            {capTab === "reporte" && (
              <div>
                <Card>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div><AsoSearch asociados={asociados} value={capRepCuil} onChange={setCapRepCuil} label="Filtrar asociado" /></div>
                    <div><Label>Desde</Label><Input type="date" value={capRepDesde} onChange={e => setCapRepDesde(e.target.value)} /></div>
                    <div><Label>Hasta</Label><Input type="date" value={capRepHasta} onChange={e => setCapRepHasta(e.target.value)} /></div>
                  </div>
                  <Btn variant="secondary" onClick={async () => {
                    const p = new URLSearchParams({ reporte: "1" });
                    if (capRepCuil) p.set("cuil_filtro", capRepCuil);
                    if (capRepDesde) p.set("desde", capRepDesde);
                    if (capRepHasta) p.set("hasta", capRepHasta);
                    const r = await fetch(`/api/capacitaciones?${p}`);
                    setCapReporte(await r.json());
                  }}>🔍 Buscar</Btn>
                </Card>
                <div className="bg-white rounded-xl shadow overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr>{["Legajo","Nombre","Capacitación","Fecha","Duración","Resultado","Observaciones",""].map(h => <th key={h} className="text-left px-3 py-3">{h}</th>)}</tr></thead>
                    <tbody>
                      {capReporte.map(c => {
                        const aso = asociados.find(a => a.cuil === c.cuil_asociado);
                        return (
                          <tr key={c.id} className="border-t border-gray-100">
                            <td className="px-3 py-2">{aso?.nro_legajo || aso?.nro_asociado || "-"}</td>
                            <td className="px-3 py-2">{c.maestro_asociados?.nombre_completo}</td>
                            <td className="px-3 py-2">{c.titulo}</td>
                            <td className="px-3 py-2">{c.fecha}</td>
                            <td className="px-3 py-2">{c.duracion_hs ? `${c.duracion_hs}hs` : "-"}</td>
                            <td className="px-3 py-2">{c.resultado || "-"}</td>
                            <td className="px-3 py-2 text-gray-500">{c.observaciones || "-"}</td>
                            <td className="px-3 py-2">
                              <button onClick={async () => {
                                if (!confirm("¿Eliminar esta capacitación?")) return;
                                await fetch("/api/capacitaciones", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id }) });
                                setCapReporte(prev => prev.filter(x => x.id !== c.id));
                              }} className="text-red-400 hover:text-red-600 text-xs">🗑️</button>
                            </td>
                          </tr>
                        );
                      })}
                      {capReporte.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-gray-400">Sin resultados</td></tr>}
                    </tbody>
                  </table>
                </div>
                {capReporte.length > 0 && (
                  <Btn variant="secondary" className="mt-3" onClick={async () => {
                    const XLSX = await import("xlsx");
                    const rows = capReporte.map(c => ({
                      Legajo: asociados.find(a => a.cuil === c.cuil_asociado)?.nro_legajo || "",
                      Nombre: c.maestro_asociados?.nombre_completo || "",
                      Capacitacion: c.titulo,
                      Fecha: c.fecha,
                      "Duracion (hs)": c.duracion_hs || "",
                      Resultado: c.resultado || "",
                      Observaciones: c.observaciones || "",
                    }));
                    const ws = XLSX.utils.json_to_sheet(rows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Capacitaciones");
                    XLSX.writeFile(wb, "capacitaciones.xlsx");
                  }}>📊 Exportar XLSX</Btn>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== INASISTENCIAS ===== */}
        {seccion === "inasistencias" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">🏥 Inasistencia Médica</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nueva","➕ Registrar"],["hist","📋 Historial"]].map(([id,label]) => (
                <button key={id} onClick={() => setMedTab(id)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${medTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>
            {medTab === "nueva" && (
              <Card>
                <div className="space-y-4">
                  <AsoSearch asociados={asociados} value={medCuil} onChange={setMedCuil} />
                  <div className="grid grid-cols-2 gap-4">
                    <div><Label>Fecha Desde</Label><Input type="date" value={medFechaDesde} onChange={e => { setMedFechaDesde(e.target.value); if (!medFechaHasta || e.target.value > medFechaHasta) setMedFechaHasta(e.target.value); }} /></div>
                    <div><Label>Fecha Hasta</Label><Input type="date" value={medFechaHasta} onChange={e => setMedFechaHasta(e.target.value)} /></div>
                  </div>
                  {medFechaDesde && medFechaHasta && medFechaDesde !== medFechaHasta && (
                    <p className="text-xs text-blue-600 bg-blue-50 px-3 py-2 rounded-lg">
                      {Math.round((new Date(medFechaHasta).getTime() - new Date(medFechaDesde).getTime()) / 86400000) + 1} días de inasistencia
                    </p>
                  )}
                  <div><Label>Motivo / Diagnóstico</Label><textarea className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none" rows={3} value={medMotivo} onChange={e => setMedMotivo(e.target.value)} /></div>
                  <Btn onClick={async () => {
                    if (!medMotivo) { setMsg({ text: "Ingresá el motivo.", ok: false }); return; }
                    await fetch("/api/medico", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil: medCuil, fecha_desde: medFechaDesde, fecha_hasta: medFechaHasta, motivo: medMotivo }) });
                    setMsg({ text: "Inasistencia médica registrada.", ok: true }); setMedMotivo("");
                  }}>💾 Registrar Inasistencia</Btn>
                </div>
              </Card>
            )}
            {medTab === "hist" && (
              <div>
                <Card>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                    <div><AsoSearch asociados={asociados} value={medRepCuil} onChange={setMedRepCuil} label="Filtrar asociado" /></div>
                    <div><Label>Desde</Label><Input type="date" value={medRepDesde} onChange={e => setMedRepDesde(e.target.value)} /></div>
                    <div><Label>Hasta</Label><Input type="date" value={medRepHasta} onChange={e => setMedRepHasta(e.target.value)} /></div>
                  </div>
                  <Btn variant="secondary" onClick={async () => {
                    const p = new URLSearchParams({ reporte: "1" });
                    if (medRepCuil) p.set("cuil_filtro", medRepCuil);
                    if (medRepDesde) p.set("desde", medRepDesde);
                    if (medRepHasta) p.set("hasta", medRepHasta);
                    const r = await fetch(`/api/medico?${p}`);
                    setMedHistorial(await r.json());
                  }}>🔍 Buscar</Btn>
                </Card>
                <div className="bg-white rounded-xl shadow overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr>{["Legajo","CUIL","Nombre","Desde","Hasta","Días","Motivo"].map(h => <th key={h} className="text-left px-4 py-3">{h}</th>)}</tr></thead>
                    <tbody>
                      {medHistorial.map(h => {
                        const aso = asociados.find(a => a.cuil === h.cuil_asociado);
                        const dias = h.fecha_desde && h.fecha_hasta
                          ? Math.round((new Date(h.fecha_hasta).getTime() - new Date(h.fecha_desde).getTime()) / 86400000) + 1
                          : 1;
                        return (
                          <tr key={h.id} className="border-t border-gray-100">
                            <td className="px-4 py-2">{aso?.nro_legajo || aso?.nro_asociado || "-"}</td>
                            <td className="px-4 py-2">{h.cuil_asociado}</td>
                            <td className="px-4 py-2">{(h.maestro_asociados as { nombre_completo?: string } | undefined)?.nombre_completo || aso?.nombre_completo || "-"}</td>
                            <td className="px-4 py-2">{h.fecha_desde}</td>
                            <td className="px-4 py-2">{h.fecha_hasta}</td>
                            <td className="px-4 py-2 text-center">{dias}</td>
                            <td className="px-4 py-2">{h.motivo}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {medHistorial.length > 0 && (
                  <Btn variant="secondary" className="mt-3" onClick={async () => {
                    const XLSX = await import("xlsx");
                    const rows = medHistorial.map(h => {
                      const aso = asociados.find(a => a.cuil === h.cuil_asociado);
                      const dias = h.fecha_desde && h.fecha_hasta ? Math.round((new Date(h.fecha_hasta).getTime() - new Date(h.fecha_desde).getTime()) / 86400000) + 1 : 1;
                      return { Legajo: aso?.nro_legajo || aso?.nro_asociado || "", CUIL: h.cuil_asociado, Nombre: aso?.nombre_completo || "", Desde: h.fecha_desde, Hasta: h.fecha_hasta, Dias: dias, Motivo: h.motivo };
                    });
                    const ws = XLSX.utils.json_to_sheet(rows);
                    const wb = XLSX.utils.book_new();
                    XLSX.utils.book_append_sheet(wb, ws, "Inasistencias");
                    XLSX.writeFile(wb, "inasistencias.xlsx");
                  }}>📊 Exportar XLSX</Btn>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===== REPORTES ===== */}
        {seccion === "reportes" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">📊 Reportes</h1>
            <Card>
              <h3 className="font-bold text-sm mb-3">Filtros</h3>
              <div className="grid grid-cols-2 gap-4 mb-3">
                <div><Label>Fecha Desde</Label><Input type="date" value={repFechaDesde} onChange={e => setRepFechaDesde(e.target.value)} /></div>
                <div><Label>Fecha Hasta</Label><Input type="date" value={repFechaHasta} onChange={e => setRepFechaHasta(e.target.value)} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Sector</Label>
                  <Select value={repSector} onChange={e => setRepSector(e.target.value)}>
                    <option value="">Todos los sectores</option>
                    {sectores.map(s => <option key={s.id} value={s.nombre}>{s.nombre}</option>)}
                  </Select>
                </div>
                <div><AsoSearch asociados={repSector ? asociados.filter(a => a.sector === repSector) : asociados} value={repCuil} onChange={setRepCuil} label="Asociado (todos si vacío)" /></div>
              </div>
            </Card>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Padrón de Asociados", url: "/api/asociados?reporte=1", file: "asociados", fechaField: null, cuilField: "cuil" },
                { label: "Sanciones", url: "/api/sanciones?reporte=1", file: "sanciones", fechaField: "fecha_desde", cuilField: "cuil_asociado" },
                { label: "Capacitaciones", url: "/api/capacitaciones?reporte=1", file: "capacitaciones", fechaField: "fecha", cuilField: "cuil_asociado" },
                { label: "Historial Médico", url: "/api/medico?reporte=1", file: "historial", fechaField: "fecha", cuilField: "cuil_asociado" },
                { label: "Préstamos", url: "/api/prestamos?reporte=1", file: "prestamos", fechaField: "fecha_otorgamiento", cuilField: "cuil_asociado" },
              ].map(rep => (
                <Card key={rep.label} className="flex items-center justify-between">
                  <span className="font-medium">{rep.label}</span>
                  <div className="flex gap-2">
                    {[{ ext: "csv", icon: "📥" }, { ext: "xlsx", icon: "📊" }].map(({ ext, icon }) => (
                      <Btn key={ext} variant="secondary" onClick={async () => {
                        const r = await fetch(rep.url);
                        let d: Record<string, unknown>[] = await r.json();
                        if (rep.fechaField && repFechaDesde) d = d.filter(row => String(row[rep.fechaField!] || "") >= repFechaDesde);
                        if (rep.fechaField && repFechaHasta) d = d.filter(row => String(row[rep.fechaField!] || "") <= repFechaHasta);
                        if (repSector) d = d.filter(row => row["sector"] === repSector || row["maestro_asociados"] === undefined);
                        if (repCuil && rep.cuilField) d = d.filter(row => row[rep.cuilField!] === repCuil);
                        if (!d.length) { setMsg({ text: "Sin datos con esos filtros.", ok: false }); return; }
                        // Aplanar maestro_asociados si existe
                        const flat = d.map(row => {
                          const r = { ...row };
                          if (r.maestro_asociados && typeof r.maestro_asociados === "object") {
                            const aso = r.maestro_asociados as Record<string, unknown>;
                            r["Nombre"] = aso.nombre_completo || "";
                            r["Nro Legajo"] = aso.nro_legajo || aso.nro_asociado || "";
                            delete r.maestro_asociados;
                          }
                          return r;
                        });
                        if (ext === "csv") {
                          const keys = Object.keys(flat[0]);
                          const csv = [keys.join(","), ...flat.map(row => keys.map(k => `"${String(row[k] || "").replace(/"/g, '""')}"`).join(","))].join("\n");
                          const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                          const a = document.createElement("a"); a.href = url; a.download = `${rep.file}.csv`; a.click();
                        } else {
                          const XLSX = await import("xlsx");
                          const ws = XLSX.utils.json_to_sheet(flat);
                          const wb = XLSX.utils.book_new();
                          XLSX.utils.book_append_sheet(wb, ws, rep.label);
                          XLSX.writeFile(wb, `${rep.file}.xlsx`);
                        }
                      }}>{icon} {ext.toUpperCase()}</Btn>
                    ))}
                  </div>
                </Card>
              ))}
            </div>

            {/* Reporte de confirmaciones de recibos */}
            {(() => {
              const periodosConf = [...new Set(confData.map(c => c.periodo))].sort().reverse();
              return (
              <div className="mt-6">
                <h3 className="font-bold text-[#1e293b] mb-3">✅ Confirmaciones de Recibos</h3>
                <Card>
                  <p className="text-sm text-gray-500 mb-3">Asociados que confirmaron o no la recepción de su liquidación por período.</p>
                  <div className="flex gap-3 items-end flex-wrap mb-3">
                    <Btn variant="secondary" disabled={confCargando} onClick={async () => {
                      setConfCargando(true);
                      const r = await fetch("/api/confirmaciones?reporte=1");
                      setConfData(await r.json());
                      setConfCargando(false);
                    }}>{confCargando ? "Cargando..." : "🔄 Cargar datos"}</Btn>
                    {periodosConf.length > 0 && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-600 mb-1">Período</label>
                        <select className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm" value={confPeriodoSel} onChange={e => setConfPeriodoSel(e.target.value)}>
                          <option value="">-- Todos --</option>
                          {periodosConf.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                    )}
                  </div>

                  {confData.length > 0 && (
                    <>
                      {(() => {
                        const filtradas = confPeriodoSel ? confData.filter(c => c.periodo === confPeriodoSel) : confData;
                        const cuils_confirmados = new Set(filtradas.map(c => c.cuil));
                        const noFirmaron = confPeriodoSel
                          ? asociados.filter(a => !cuils_confirmados.has(a.cuil))
                          : [];
                        return (
                          <>
                            <div className="overflow-x-auto mb-3">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                  <tr>{["Nro","Nombre","CUIL","Período","Fecha confirmación","IP"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                                </thead>
                                <tbody>
                                  {filtradas.map((c, i) => (
                                    <tr key={i} className="border-t border-gray-100">
                                      <td className="px-3 py-1.5">{c.maestro_asociados?.nro_asociado || "-"}</td>
                                      <td className="px-3 py-1.5">{c.maestro_asociados?.nombre_completo || c.cuil}</td>
                                      <td className="px-3 py-1.5">{c.cuil}</td>
                                      <td className="px-3 py-1.5">{c.periodo}</td>
                                      <td className="px-3 py-1.5">{new Date(c.fecha_confirmacion).toLocaleString("es-AR")}</td>
                                      <td className="px-3 py-1.5 text-gray-400 text-xs">{c.ip || "-"}</td>
                                    </tr>
                                  ))}
                                  {filtradas.length === 0 && <tr><td colSpan={6} className="px-3 py-4 text-center text-gray-400">Sin confirmaciones</td></tr>}
                                </tbody>
                              </table>
                            </div>
                            {confPeriodoSel && noFirmaron.length > 0 && (
                              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
                                <div className="font-semibold text-red-700 text-sm mb-2">⚠️ {noFirmaron.length} asociados sin confirmar para {confPeriodoSel}:</div>
                                <div className="text-sm text-red-600">{noFirmaron.map(a => a.nombre_completo).join(", ")}</div>
                              </div>
                            )}
                            <Btn variant="secondary" onClick={async () => {
                              const XLSX = await import("xlsx");
                              const wb = XLSX.utils.book_new();
                              const rowsFirmaron = filtradas.map(c => ({
                                "Nro": c.maestro_asociados?.nro_asociado || "",
                                "Nombre": c.maestro_asociados?.nombre_completo || c.cuil,
                                "CUIL": c.cuil,
                                "Período": c.periodo,
                                "Fecha confirmación": new Date(c.fecha_confirmacion).toLocaleString("es-AR"),
                                "IP": c.ip || "",
                              }));
                              XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsFirmaron.length ? rowsFirmaron : [{ "Info": "Sin datos" }]), "Confirmaron");
                              if (confPeriodoSel && noFirmaron.length) {
                                const rowsNo = noFirmaron.map(a => ({ "Nro": a.nro_asociado || "", "Nombre": a.nombre_completo, "CUIL": a.cuil, "Período": confPeriodoSel, "Estado": "NO confirmado" }));
                                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsNo), "No confirmaron");
                              }
                              XLSX.writeFile(wb, `confirmaciones${confPeriodoSel ? "_" + confPeriodoSel.replace(/\s+/g, "_") : ""}.xlsx`);
                            }}>📊 Exportar XLSX</Btn>
                          </>
                        );
                      })()}
                    </>
                  )}
                  {confData.length === 0 && !confCargando && <p className="text-xs text-gray-400">Hacé click en "Cargar datos" para ver el reporte.</p>}
                </Card>
              </div>
              );
            })()}

            {/* Reporte de liquidación por asociado */}
            <div className="mt-6">
              <h3 className="font-bold text-[#1e293b] mb-3">📋 Liquidación por Asociado</h3>
              <Card>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <AsoSearch asociados={[...asociados, ...todosAsociados.filter(a => !a.activo && !asociados.find(b => b.cuil === a.cuil))]} value={repLiqCuil} onChange={async cuil => {
                      setRepLiqCuil(cuil);
                      setRepLiqRows([]);
                      setRepLiqPeriodosSel([]);
                      if (!cuil) { setRepLiqPeriodos([]); return; }
                      const r = await fetch(`/api/liquidaciones?cuil=${cuil}`);
                      const ps: string[] = await r.json();
                      setRepLiqPeriodos(ps);
                    }} label="Asociado" />
                  </div>
                  <div>
                    <Label>Períodos (seleccioná uno o más)</Label>
                    {repLiqPeriodos.length === 0
                      ? <p className="text-xs text-gray-400 mt-2">Seleccioná un asociado para ver sus períodos</p>
                      : <>
                          <Input placeholder="Filtrar por período o año..." className="mb-2" onChange={e => {
                            const v = e.target.value.toLowerCase();
                            const list = document.getElementById("repliq-periodos-list");
                            if (list) list.querySelectorAll("label").forEach(l => {
                              (l as HTMLElement).style.display = l.textContent?.toLowerCase().includes(v) ? "" : "none";
                            });
                          }} />
                          <div id="repliq-periodos-list" className="border border-gray-200 rounded-lg max-h-36 overflow-y-auto">
                            {repLiqPeriodos.map(p => (
                              <label key={p} className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-gray-50 cursor-pointer border-b border-gray-50">
                                <input type="checkbox" checked={repLiqPeriodosSel.includes(p)}
                                  onChange={e => setRepLiqPeriodosSel(prev => e.target.checked ? [...prev, p] : prev.filter(x => x !== p))} />
                                {p}
                              </label>
                            ))}
                          </div>
                        </>
                    }
                  </div>
                </div>
                <Btn disabled={!repLiqCuil || repLiqPeriodosSel.length === 0 || repLiqLoading} onClick={async () => {
                  setRepLiqLoading(true);
                  const resultados = await Promise.all(
                    repLiqPeriodosSel.map(p => fetch(`/api/liquidaciones?cuil=${repLiqCuil}&periodo=${encodeURIComponent(p)}`).then(r => r.json()).then((rows: { descripcion: string; tipo_concepto: string; cantidad: number; importe: number; neto?: number; jornal_basico?: number; sector?: string; categoria?: string }[]) => rows.map(row => ({ ...row, periodo: p }))))
                  );
                  setRepLiqRows(resultados.flat());
                  setRepLiqLoading(false);
                }}>{repLiqLoading ? "Buscando..." : "🔍 Ver detalle"}</Btn>

                {repLiqRows.length > 0 && (() => {
                  const tiposValidos = ["Remunerativo", "No Remunerativo", "Retención", "Redondeo"];
                  const aso = [...asociados, ...todosAsociados].find(a => a.cuil === repLiqCuil);
                  const periodosMostrados = repLiqPeriodosSel.length > 0 ? repLiqPeriodosSel : [...new Set(repLiqRows.map(r => r.periodo).filter(Boolean))];
                  return (
                    <div className="mt-4">
                      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm mb-4 p-3 bg-gray-50 rounded-lg">
                        <span><span className="font-medium">Asociado:</span> {aso?.nombre_completo}</span>
                        <span><span className="font-medium">Sector:</span> {repLiqRows[0]?.sector}</span>
                        <span><span className="font-medium">Categoría:</span> {repLiqRows[0]?.categoria}</span>
                        {repLiqRows[0]?.jornal_basico ? <span><span className="font-medium">Jornal básico:</span> ${fmt(repLiqRows[0].jornal_basico)}</span> : null}
                      </div>
                      {periodosMostrados.map(p => {
                        const filas = repLiqRows.filter(r => r.periodo === p && tiposValidos.includes(r.tipo_concepto)).sort((a, b) => a.descripcion.localeCompare(b.descripcion, "es"));
                        const neto = repLiqRows.find(r => r.periodo === p)?.neto || filas.reduce((s, r) => s + (r.tipo_concepto === "Retención" ? -Math.abs(r.importe) : r.importe), 0);
                        return (
                          <div key={p} className="mb-6">
                            <h4 className="font-semibold text-sm text-[#1e293b] mb-2 px-1">📅 {p}</h4>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                  <tr><th className="text-left px-4 py-2">Concepto</th><th className="px-4 py-2 text-center">Cant.</th><th className="text-right px-4 py-2">Importe ($)</th></tr>
                                </thead>
                                <tbody>
                                  {filas.map((r, i) => (
                                    <tr key={i} className="border-t border-gray-100">
                                      <td className="px-4 py-1.5">{r.descripcion}</td>
                                      <td className="px-4 py-1.5 text-center">{r.cantidad || ""}</td>
                                      <td className={`px-4 py-1.5 text-right font-mono ${r.tipo_concepto === "Retención" ? "text-red-500" : ""}`}>
                                        {r.tipo_concepto === "Retención" ? `-${fmt(Math.abs(r.importe))}` : fmt(r.importe)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div className="mt-2 text-right font-bold text-base text-[#1e293b]">NETO: $ {fmt(neto)}</div>
                          </div>
                        );
                      })}
                      {periodosMostrados.length > 1 && (
                        <div className="mt-2 pt-3 border-t-2 border-[#1e293b] text-right font-bold text-lg text-[#1e293b]">
                          TOTAL NETO ({periodosMostrados.length} períodos): $ {fmt(periodosMostrados.reduce((total, p) => {
                            const filas = repLiqRows.filter(r => r.periodo === p && tiposValidos.includes(r.tipo_concepto));
                            const neto = repLiqRows.find(r => r.periodo === p)?.neto || filas.reduce((s, r) => s + (r.tipo_concepto === "Retención" ? -Math.abs(r.importe) : r.importe), 0);
                            return total + neto;
                          }, 0))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </Card>
            </div>

            {/* Reporte de costos por sector */}
            <div className="mt-6">
              <h3 className="font-bold text-[#1e293b] mb-3">💰 Costos por Sector</h3>
              <Card>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <Label>Sectores (uno o más)</Label>
                    <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto p-2 space-y-1">
                      <label className="flex items-center gap-2 text-sm font-medium px-2 py-1 border-b border-gray-100 mb-1">
                        <input type="checkbox" checked={costSectoresAll} onChange={e => {
                          setCostSectoresAll(e.target.checked);
                          setCostSectoresSel(e.target.checked ? [] : sectores.map(s => s.nombre));
                          setCostData(null);
                        }} />
                        Todos los sectores
                      </label>
                      {sectores.map(s => (
                        <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
                          <input type="checkbox" checked={costSectoresAll || costSectoresSel.includes(s.nombre)} onChange={e => {
                            if (costSectoresAll) {
                              setCostSectoresAll(false);
                              setCostSectoresSel(sectores.map(x => x.nombre).filter(x => x !== s.nombre));
                            } else {
                              setCostSectoresSel(prev => e.target.checked ? [...prev, s.nombre] : prev.filter(x => x !== s.nombre));
                            }
                            setCostData(null);
                          }} />
                          {s.nombre}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label>Períodos (uno o más)</Label>
                    <Input placeholder="Filtrar por período o año..." className="mb-2" onChange={e => {
                      const v = e.target.value.toLowerCase();
                      const list = document.getElementById("cost-periodos-list");
                      if (list) list.querySelectorAll("label").forEach(l => {
                        (l as HTMLElement).style.display = l.textContent?.toLowerCase().includes(v) ? "" : "none";
                      });
                    }} />
                    <div id="cost-periodos-list" className="border border-gray-200 rounded-lg max-h-32 overflow-y-auto p-2 space-y-1">
                      {periodos.map(p => (
                        <label key={p} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
                          <input type="checkbox" checked={costPeriodosSel.includes(p)} onChange={e => {
                            setCostPeriodosSel(prev => e.target.checked ? [...prev, p] : prev.filter(x => x !== p));
                            setCostData(null);
                          }} />
                          {p}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <Btn disabled={costPeriodosSel.length === 0 || costLoading} onClick={async () => {
                  setCostLoading(true);
                  const r = await fetch(`/api/liquidaciones?periodos=${encodeURIComponent(costPeriodosSel.join(","))}`);
                  const rows: { cuil: string; periodo: string; tipo_concepto: string; importe: number; haberes_rem?: number; haberes_no_rem?: number; retenciones?: number; neto?: number }[] = await r.json();

                  // Agrupar por cuil+periodo y tomar el máximo de los campos que se repiten por fila (ver CLAUDE.md)
                  type Acc = { rem: number; noRem: number; ret: number; neto: number };
                  const porCuilPeriodo = new Map<string, Acc>();
                  for (const row of rows) {
                    const key = `${row.cuil}__${row.periodo}`;
                    const prev = porCuilPeriodo.get(key) || { rem: 0, noRem: 0, ret: 0, neto: 0 };
                    porCuilPeriodo.set(key, {
                      rem: Math.max(prev.rem, row.haberes_rem || 0),
                      noRem: Math.max(prev.noRem, row.haberes_no_rem || 0),
                      ret: Math.max(prev.ret, row.retenciones || 0),
                      neto: Math.max(prev.neto, row.neto || 0),
                    });
                  }

                  // Sumar entre períodos, por asociado
                  const porCuil = new Map<string, Acc>();
                  for (const [key, acc] of porCuilPeriodo) {
                    const cuil = key.split("__")[0];
                    const prev = porCuil.get(cuil) || { rem: 0, noRem: 0, ret: 0, neto: 0 };
                    porCuil.set(cuil, {
                      rem: prev.rem + acc.rem,
                      noRem: prev.noRem + acc.noRem,
                      ret: prev.ret + acc.ret,
                      neto: prev.neto + acc.neto,
                    });
                  }

                  const todos = [...asociados, ...todosAsociados];
                  let result = [...porCuil.entries()].map(([cuil, acc]) => {
                    const aso = todos.find(a => a.cuil === cuil);
                    return {
                      cuil,
                      nombre: aso?.nombre_completo || cuil,
                      legajo: aso?.nro_legajo || aso?.nro_asociado || "-",
                      sector: aso?.sector || "Sin sector",
                      ...acc,
                    };
                  });

                  if (!costSectoresAll) result = result.filter(r => costSectoresSel.includes(r.sector));
                  result.sort((a, b) => a.sector.localeCompare(b.sector, "es") || a.nombre.localeCompare(b.nombre, "es"));

                  if (!result.length) { setMsg({ text: "Sin datos con esos filtros.", ok: false }); setCostLoading(false); return; }
                  setCostData(result);
                  setCostLoading(false);
                }}>{costLoading ? "Calculando..." : "🔍 Calcular"}</Btn>

                {costData && (() => {
                  const porSector = new Map<string, typeof costData>();
                  for (const row of costData) {
                    if (!porSector.has(row.sector)) porSector.set(row.sector, []);
                    porSector.get(row.sector)!.push(row);
                  }
                  const totalGeneral = costData.reduce((s, r) => ({ rem: s.rem + r.rem, noRem: s.noRem + r.noRem, ret: s.ret + r.ret, neto: s.neto + r.neto }), { rem: 0, noRem: 0, ret: 0, neto: 0 });

                  return (
                    <div className="mt-4 space-y-5">
                      {[...porSector.entries()].map(([sector, filas]) => {
                        const sub = filas.reduce((s, r) => ({ rem: s.rem + r.rem, noRem: s.noRem + r.noRem, ret: s.ret + r.ret, neto: s.neto + r.neto }), { rem: 0, noRem: 0, ret: 0, neto: 0 });
                        return (
                          <div key={sector}>
                            <h4 className="font-bold text-sm text-[#1e293b] mb-2">{sector} <span className="text-gray-400 font-normal">({filas.length} asociados)</span></h4>
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                  <tr>{["Legajo","Nombre","Remunerativo","No Remunerativo","Retenciones","Neto"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                                </thead>
                                <tbody>
                                  {filas.map(r => (
                                    <tr key={r.cuil} className="border-t border-gray-100">
                                      <td className="px-3 py-1.5">{r.legajo}</td>
                                      <td className="px-3 py-1.5">{r.nombre}</td>
                                      <td className="px-3 py-1.5 font-mono">${fmt(r.rem)}</td>
                                      <td className="px-3 py-1.5 font-mono">${fmt(r.noRem)}</td>
                                      <td className="px-3 py-1.5 font-mono text-red-500">-${fmt(r.ret)}</td>
                                      <td className="px-3 py-1.5 font-mono font-medium">${fmt(r.neto)}</td>
                                    </tr>
                                  ))}
                                  <tr className="border-t-2 border-gray-200 bg-gray-50 font-bold">
                                    <td className="px-3 py-2" colSpan={2}>Subtotal {sector}</td>
                                    <td className="px-3 py-2 font-mono">${fmt(sub.rem)}</td>
                                    <td className="px-3 py-2 font-mono">${fmt(sub.noRem)}</td>
                                    <td className="px-3 py-2 font-mono text-red-500">-${fmt(sub.ret)}</td>
                                    <td className="px-3 py-2 font-mono">${fmt(sub.neto)}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })}
                      <div className="border-t-2 border-[#1e293b] pt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm font-bold text-[#1e293b]">
                        <span>TOTAL GENERAL ({costData.length} asociados)</span>
                        <span>Remunerativo: ${fmt(totalGeneral.rem)}</span>
                        <span>No Remunerativo: ${fmt(totalGeneral.noRem)}</span>
                        <span className="text-red-500">Retenciones: -${fmt(totalGeneral.ret)}</span>
                        <span>Neto: ${fmt(totalGeneral.neto)}</span>
                      </div>
                      <Btn variant="secondary" onClick={async () => {
                        const XLSX = await import("xlsx");
                        const rows = costData.map(r => ({
                          "SECTOR": r.sector, "LEGAJO": r.legajo, "NOMBRE": r.nombre,
                          "REMUNERATIVO": r.rem, "NO REMUNERATIVO": r.noRem, "RETENCIONES": r.ret, "NETO": r.neto,
                        }));
                        rows.push({ "SECTOR": "TOTAL GENERAL", "LEGAJO": "", "NOMBRE": "", "REMUNERATIVO": totalGeneral.rem, "NO REMUNERATIVO": totalGeneral.noRem, "RETENCIONES": totalGeneral.ret, "NETO": totalGeneral.neto });
                        const ws = XLSX.utils.json_to_sheet(rows);
                        const wb = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(wb, ws, "Costos por Sector");
                        XLSX.writeFile(wb, "costos_por_sector.xlsx");
                      }}>📊 Exportar XLSX</Btn>
                    </div>
                  );
                })()}
              </Card>
            </div>
          </div>
        )}

        {/* ===== USUARIOS ===== */}
        {seccion === "usuarios" && session.rol === "admin" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">👥 Gestión de Usuarios</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["nuevo","➕ Crear"],["lista","📋 Listado"],["blanqueo","🔑 Blanquear Clave"]].map(([id,label]) => (
                <button key={id} onClick={() => setUTab(id)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${uTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>
            {uTab === "nuevo" && (
              <Card className="max-w-sm">
                <div className="space-y-4">
                  <div><Label>Usuario</Label><Input value={nuUser} onChange={e => setNuUser(e.target.value)} /></div>
                  <div><Label>Contraseña</Label><Input type="password" value={nuPass} onChange={e => setNuPass(e.target.value)} /></div>
                  <div><Label>Rol</Label>
                    <Select value={nuRol} onChange={e => setNuRol(e.target.value)}>
                      <option>auxiliar</option><option>admin</option>
                    </Select>
                  </div>
                  <Btn onClick={async () => {
                    if (!nuUser || !nuPass) { setMsg({ text: "Completá todos los campos.", ok: false }); return; }
                    const r = await fetch("/api/usuarios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: nuUser, password: nuPass, rol: nuRol }) });
                    const d = await r.json();
                    setMsg({ text: d.error || `Usuario '${nuUser}' creado.`, ok: !d.error });
                    if (!d.error) { setNuUser(""); setNuPass(""); fetch("/api/usuarios").then(r => r.json()).then(setUsuarios); }
                  }}>Crear Usuario</Btn>
                </div>
              </Card>
            )}
            {uTab === "lista" && (
              <div>
                <Btn variant="secondary" className="mb-3" onClick={() => fetch("/api/usuarios").then(r => r.json()).then(setUsuarios)}>🔄 Cargar lista</Btn>
                <div className="bg-white rounded-xl shadow overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-600"><tr><th className="text-left px-4 py-3">Usuario</th><th className="text-left px-4 py-3">Rol</th></tr></thead>
                    <tbody>{usuarios.map(u => <tr key={u.id} className="border-t border-gray-100"><td className="px-4 py-2 font-medium">{u.username}</td><td className="px-4 py-2"><span className={`px-2 py-0.5 rounded text-xs ${u.rol === "admin" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"}`}>{u.rol}</span></td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            )}
            {uTab === "blanqueo" && (
              <Card className="max-w-sm">
                <div className="space-y-4">
                  <div><Label>Usuario a resetear</Label><Input value={blanqUser} onChange={e => setBlanqUser(e.target.value)} /></div>
                  <div><Label>Nueva clave</Label><Input type="password" value={blanqPass} onChange={e => setBlanqPass(e.target.value)} /></div>
                  <Btn onClick={async () => {
                    const r = await fetch("/api/usuarios", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: blanqUser, password: blanqPass }) });
                    const d = await r.json();
                    setMsg({ text: d.error || `Clave de '${blanqUser}' actualizada.`, ok: !d.error });
                    setBlanqUser(""); setBlanqPass("");
                  }}>🔑 Blanquear Clave</Btn>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ===== LOG DE ACTIVIDAD ===== */}
        {seccion === "auditlog" && session.rol === "admin" && (() => {
          const filtrados = auditData.filter(r => {
            if (auditUser && r.username !== auditUser) return false;
            if (auditDesde && r.fecha < auditDesde) return false;
            if (auditHasta && r.fecha > auditHasta + "T23:59:59") return false;
            return true;
          });
          const usuarios_audit = [...new Set(auditData.map(r => r.username))].sort();
          return (
            <div>
              <h1 className="text-2xl font-bold text-[#1e293b] mb-4">📋 Log de Actividad</h1>
              <Card>
                <p className="text-sm text-gray-500 mb-3">Registro de acciones realizadas por usuarios auxiliares.</p>
                <div className="flex gap-3 items-end flex-wrap mb-4">
                  <Btn variant="secondary" disabled={auditCargando} onClick={async () => { setAuditCargando(true); const r = await fetch("/api/audit-log"); setAuditData(await r.json()); setAuditCargando(false); }}>
                    {auditCargando ? "Cargando..." : "🔄 Cargar registros"}
                  </Btn>
                  {usuarios_audit.length > 0 && (
                    <div>
                      <Label>Usuario</Label>
                      <Select value={auditUser} onChange={e => setAuditUser(e.target.value)}>
                        <option value="">Todos</option>
                        {usuarios_audit.map(u => <option key={u} value={u}>{u}</option>)}
                      </Select>
                    </div>
                  )}
                  {auditData.length > 0 && (<>
                    <div><Label>Desde</Label><Input type="date" value={auditDesde} onChange={e => setAuditDesde(e.target.value)} /></div>
                    <div><Label>Hasta</Label><Input type="date" value={auditHasta} onChange={e => setAuditHasta(e.target.value)} /></div>
                    {(auditDesde || auditHasta || auditUser) && <Btn variant="secondary" onClick={() => { setAuditDesde(""); setAuditHasta(""); setAuditUser(""); }}>✕ Limpiar</Btn>}
                  </>)}
                  {auditData.length > 0 && (
                    <Btn variant="secondary" onClick={async () => {
                      const XLSX = await import("xlsx");
                      const rows = filtrados.map(r => ({
                        "Usuario": r.username,
                        "Acción": r.accion,
                        "Detalle": r.detalle || "",
                        "Fecha": new Date(r.fecha).toLocaleString("es-AR"),
                      }));
                      const wb = XLSX.utils.book_new();
                      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Log");
                      XLSX.writeFile(wb, "log_actividad.xlsx");
                    }}>📊 Exportar XLSX</Btn>
                  )}
                </div>
                {filtrados.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-gray-600">
                        <tr>{["Usuario","Acción","Detalle","Fecha"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                      </thead>
                      <tbody>
                        {filtrados.map(r => (
                          <tr key={r.id} className="border-t border-gray-100">
                            <td className="px-3 py-1.5 font-medium">{r.username}</td>
                            <td className="px-3 py-1.5">
                              <span className={`px-2 py-0.5 rounded text-xs ${r.accion === "baja" ? "bg-red-100 text-red-700" : r.accion === "alta" ? "bg-green-100 text-green-700" : r.accion === "modificación" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-600"}`}>
                                {r.accion}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 text-gray-600">{r.detalle || "-"}</td>
                            <td className="px-3 py-1.5 text-gray-400 text-xs">{new Date(r.fecha).toLocaleString("es-AR")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  !auditCargando && <p className="text-xs text-gray-400">Hacé click en "Cargar registros" para ver el log.</p>
                )}
              </Card>
            </div>
          );
        })()}

        {/* ===== CARGAR EXCEL ===== */}
        {seccion === "excel" && session.rol === "admin" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">📁 Liquidaciones</h1>
            <div className="flex gap-2 bg-gray-100 p-1 rounded-xl mb-6 border border-gray-200 w-fit">
              {[["cargar","📤 Cargar Excel"],["editar","✏️ Corregir por Asociado"]].map(([id,label]) => (
                <button key={id} onClick={() => setExcelTab(id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${excelTab === id ? "bg-white text-[#1e293b] shadow" : "text-gray-500"}`}>{label}</button>
              ))}
            </div>

            {excelTab === "cargar" && (<>
              <p className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg mb-4">💡 Cada Excel que subás se acumula como historial. Nunca se pisa información anterior.</p>
              <Card>
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-400 transition-colors mb-4">
                  <input type="file" accept=".xls,.xlsx" onChange={e => setLiqFile(e.target.files?.[0] || null)} className="hidden" id="liq-file" />
                  <label htmlFor="liq-file" className="cursor-pointer">
                    <div className="text-3xl mb-2">📊</div>
                    <div className="text-sm text-gray-500">{liqFile ? liqFile.name : "Seleccioná el Excel de liquidaciones (exportado de Onvio)"}</div>
                  </label>
                </div>
                <div className="mb-4"><Label>Nombre del período</Label><Input value={liqPeriodo} onChange={e => setLiqPeriodo(e.target.value)} placeholder="Ej: JUNIO 2026 - 1RA QUINCENA" /></div>
                {liqPeriodo && periodos.includes(liqPeriodo) && <p className="text-amber-600 text-sm bg-amber-50 p-3 rounded-lg mb-4">⚠️ El período <b>{liqPeriodo}</b> ya fue cargado. Si cargás de nuevo se duplicarán los registros.</p>}
                <Btn onClick={cargarLiquidacion} disabled={!liqFile || !liqPeriodo || liqCargando}>{liqCargando ? "Cargando..." : "📤 Cargar Liquidación"}</Btn>
              </Card>
              {periodos.length > 0 && (
                <Card>
                  <h3 className="font-bold mb-3">Períodos ya cargados:</h3>
                  <Input placeholder="Buscar período..." value={periodoBusq} onChange={e => setPeriodoBusq(e.target.value)} className="mb-3" />
                  <ul className="space-y-1">
                    {periodos.filter(p => p.toLowerCase().includes(periodoBusq.toLowerCase())).map(p => (
                      <li key={p} className="flex items-center justify-between text-sm text-gray-600 hover:bg-gray-50 px-2 py-1 rounded">
                        <span>• {p}</span>
                        <button onClick={async () => {
                          if (!confirm(`¿Borrar todos los registros de "${p}"? Esta acción no se puede deshacer.`)) return;
                          const r = await fetch("/api/liquidaciones", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ periodo: p }) });
                          const d = await r.json();
                          if (d.ok) { setMsg({ text: `Período "${p}" eliminado.`, ok: true }); fetch("/api/liquidaciones?list=1").then(r => r.json()).then(setPeriodos); }
                          else setMsg({ text: `Error: ${d.error}`, ok: false });
                        }} className="text-red-400 hover:text-red-600 text-xs ml-4">🗑️ Borrar</button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>)}

            {excelTab === "editar" && (
              <Card>
                <p className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg mb-4">Subí el Excel con los datos correctos (puede tener uno o varios asociados). Se reemplazarán solo las filas de los CUILs que aparezcan en el Excel para el período seleccionado.</p>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <Label>Período a corregir</Label>
                    <Select value={editLiqPeriodo} onChange={e => setEditLiqPeriodo(e.target.value)}>
                      <option value="">Seleccioná un período</option>
                      {periodos.map(p => <option key={p} value={p}>{p}</option>)}
                    </Select>
                  </div>
                </div>
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-400 transition-colors mb-4">
                  <input type="file" accept=".xls,.xlsx" onChange={e => setEditLiqFile(e.target.files?.[0] || null)} className="hidden" id="edit-liq-file" />
                  <label htmlFor="edit-liq-file" className="cursor-pointer">
                    <div className="text-3xl mb-2">📊</div>
                    <div className="text-sm text-gray-500">{editLiqFile ? editLiqFile.name : "Excel con los datos corregidos (uno o varios asociados)"}</div>
                  </label>
                </div>
                <Btn disabled={!editLiqPeriodo || !editLiqFile || editLiqCargando} onClick={async () => {
                  if (!editLiqFile || !editLiqPeriodo) return;
                  setEditLiqCargando(true);
                  const XLSX = await import("xlsx");
                  const buf = await editLiqFile.arrayBuffer();
                  const wb = XLSX.read(buf, { type: "array", raw: false, codepage: 1252 });
                  const ws = wb.Sheets[wb.SheetNames[0]];
                  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
                  function col(r: Record<string, unknown>, ...keys: string[]): unknown { for (const k of keys) { if (r[k] !== null && r[k] !== undefined) return r[k]; } return null; }
                  const todasFilas = rows.map(r => ({
                    cuil: String(r["CUIL"] || "").replace(/-/g, "").replace(/\s/g, "").trim(),
                    periodo: editLiqPeriodo,
                    nro_legajo: String(col(r, "Nro. de Legajo", "Nro. Legajo", "Nro Legajo", "Legajo") || "").trim() || null,
                    nombre_completo: String(col(r, "Apellido y Nombre", "Nombre y Apellido", "Nombre Completo", "Nombre") || "").trim() || null,
                    descripcion: String(col(r, "Descripción Concepto", "Descripcion Concepto", "Descripción", "Descripcion", "Concepto") || "").trim(),
                    tipo_concepto: String(col(r, "Tipo de Concepto", "Tipo Concepto", "Tipo") || "").trim(),
                    cantidad: parseArgNum(col(r, "Cantidad", "Cant.", "Cant", "Unidades", "Hs.", "Horas")),
                    importe: parseArgNum(col(r, "Importe Calc", "Importe Calculado", "Importe", "Monto")),
                    sector: String(col(r, "Sector", "Sección", "Seccion", "Area", "Área") || "").trim() || null,
                    categoria: String(col(r, "Categoría", "Categoria", "Cat.", "Categ.") || "").trim() || null,
                    jornal_basico: parseArgNum(col(r, "Jornal / Básico", "Jornal/Básico", "Jornal/Basico", "Jornal Básico", "Jornal Basico", "Jornal")),
                    neto: parseArgNum(col(r, "NETO", "Neto", "Neto a Cobrar")),
                    haberes_rem: parseArgNum(col(r, "Haberes remunerativos", "Haberes Remunerativos", "Total Remunerativos")),
                    haberes_no_rem: parseArgNum(col(r, "Haberes No remunerativos", "Haberes No Remunerativos", "Total No Remunerativos")),
                    retenciones: parseArgNum(col(r, "Retenciones", "Total Retenciones", "Total de Retenciones")),
                  })).filter(f => f.cuil);
                  const cuils = [...new Set(todasFilas.map(f => f.cuil))];
                  if (!cuils.length) { setMsg({ text: "No se encontraron CUILs válidos en el Excel.", ok: false }); setEditLiqCargando(false); return; }
                  for (const cuil of cuils) {
                    await fetch("/api/liquidaciones/cuil", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cuil, periodo: editLiqPeriodo }) });
                  }
                  const r = await fetch("/api/liquidaciones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filas: todasFilas, reemplazar: false }) });
                  const d = await r.json();
                  setMsg({ text: `✅ ${d.insertados} filas reemplazadas para ${cuils.length} asociado(s) en "${editLiqPeriodo}".`, ok: true });
                  setEditLiqCargando(false);
                }}>{editLiqCargando ? "Procesando..." : "✅ Reemplazar liquidación"}</Btn>
              </Card>
            )}
          </div>
        )}

        {/* ===== ARCHIVO BANCO ===== */}
        {seccion === "banco" && (() => {
          const leerGrilla = async (file: File) => {
            const XLSX = await import("xlsx");
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: null });
            const pagos = rows
              .filter(r => String(r["Forma de Pago"] || "").trim() === "Depósito Bancario" && r["CBU"])
              .map(r => ({
                nombre: String(r["Nombre y Apellido"] || "").trim(),
                cuil: String(r["C.U.I.L."] || "").replace(/-/g, "").replace(/\s/g, "").trim(),
                cbu: String(r["CBU"] || "").trim(),
                importe: Number(r["Importe"] || 0),
              }));
            const efectivo = rows
              .filter(r => String(r["Forma de Pago"] || "").trim() !== "Depósito Bancario")
              .map(r => ({
                nombre: String(r["Nombre y Apellido"] || "").trim(),
                formaPago: String(r["Forma de Pago"] || "").trim(),
                importe: Number(r["Importe"] || 0),
              }))
              .filter(r => r.nombre && r.importe > 0);
            setBancoPreview(pagos);
            setBancoEfectivo(efectivo);
            setBancoMsg(pagos.length > 0 ? `${pagos.length} transferencias encontradas.` : "No se encontraron filas con 'Depósito Bancario'.");
          };

          const generarArchivoBanco = async () => {
            if (!bancoPreview.length) return;
            const XLSX = await import("xlsx");
            const wb = XLSX.utils.book_new();

            // Hoja Pagos con estructura del banco
            const headers = ["Forma de pago", "Orden de pago", "Razón social del beneficiario (Opcional)", "Tipo de documento", "CUIT / CUIL", "Fecha de pago", "Importe del pago", "Número de instrumento del pago"];
            const [fy, fm, fd] = bancoFecha.split("-");
            const fechaPago = `${fd}/${fm}/${fy}`;
            const dataRows = bancoPreview.map(p => ({
              "Forma de pago": "T",
              "Orden de pago": null,
              "Razón social del beneficiario (Opcional)": p.nombre,
              "Tipo de documento": "CUIL",
              "CUIT / CUIL": Number(p.cuil),
              "Fecha de pago": fechaPago,
              "Importe del pago": p.importe,
              "Número de instrumento del pago": p.cbu,
            }));

            // Fila encabezado "Numero de Envío" en fila 2, datos desde fila 8 (igual que template)
            const aoa: unknown[][] = [
              [null],
              [null, null, null, null, null, "Numero de Envío:"],
              [null], [null], [null],
              ["INFORMACIÓN DEL PAGO"],
              headers,
              ...dataRows.map(r => [r["Forma de pago"], r["Orden de pago"], r["Razón social del beneficiario (Opcional)"], r["Tipo de documento"], r["CUIT / CUIL"], r["Fecha de pago"], r["Importe del pago"], r["Número de instrumento del pago"]]),
            ];

            const ws = XLSX.utils.aoa_to_sheet(aoa);

            // Hoja Ayuda (vacía con versión)
            const wsAyuda = XLSX.utils.aoa_to_sheet([[null, null, null, "V2.9"]]);
            // Hoja Beneficiarios
            const wsBenef = XLSX.utils.aoa_to_sheet([
              [null],[null],[null],[null],[null],
              ["DATOS DEL BENEFICIARIO DEL PAGO"],
              ["CUIT","Domicilio","Código postal","Localidad","Provincia","Email del beneficiario","Teléfono celular"],
            ]);
            // Hoja Liquidaciónes
            const wsLiq = XLSX.utils.aoa_to_sheet([
              [null],[null],[null],[null],[null],
              ["INFORMACIÓN DEL DOCUMENTO"],
              ["Orden de pago","Tipo de comprobante","Número de comprobante","Fecha de comprobante","Número de cuota\n(opcional)","Importe total comprobante"],
            ]);
            // Hoja Retenciones
            const wsRet = XLSX.utils.aoa_to_sheet([
              [null],[null],[null],[null],[null],
              ["DATOS DE LA RETENCIÓN",null,null,null,null,null,null,null,null,"PROPIO GANANCIAS (GA)"],
              ["Tipo de retención","Orden de pago","Número de retención","Alicuota","Importe sujeto a la retención","Importe retenido","Concepto de la retención","Observaciones\n(Opcional)","Propios retención \n(Opcional)","Total facturado","Total retenido"],
            ]);

            XLSX.utils.book_append_sheet(wb, wsAyuda, "Ayuda");
            XLSX.utils.book_append_sheet(wb, ws, "Pagos");
            XLSX.utils.book_append_sheet(wb, wsBenef, "Beneficiarios");
            XLSX.utils.book_append_sheet(wb, wsLiq, "Liquidaciónes");
            XLSX.utils.book_append_sheet(wb, wsRet, "Retenciones");

            const fecha = bancoFecha.replace(/-/g, "");
            XLSX.writeFile(wb, `Archivo_Banco_${fecha}.xlsx`);
          };

          return (
            <div>
              <h1 className="text-2xl font-bold text-[#1e293b] mb-4">🏦 Generar Archivo para el Banco</h1>
              <Card>
                <p className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg mb-4">
                  Subí la Grilla de Pagos exportada de tu sistema de liquidación. Se generará el archivo listo para enviar al banco con las transferencias (solo los pagos con CBU).
                </p>
                <div className="mb-4">
                  <Label>Grilla de Pagos (Excel)</Label>
                  <input type="file" accept=".xlsx,.xls" onChange={async e => {
                    const f = e.target.files?.[0] || null;
                    setBancoFile(f);
                    setBancoPreview([]);
                    setBancoMsg("");
                    if (f) await leerGrilla(f);
                  }} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 mt-1" />
                </div>
                <div className="mb-4">
                  <Label>Fecha de pago</Label>
                  <Input type="date" value={bancoFecha} onChange={e => setBancoFecha(e.target.value)} />
                </div>
                {bancoMsg && <p className="text-sm text-gray-600 mb-3">{bancoMsg}</p>}
                {bancoPreview.length > 0 && (
                  <>
                    <div className="overflow-x-auto mb-4">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                          <tr>{["Nombre", "CUIL", "CBU", "Importe"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                          {bancoPreview.map((p, i) => (
                            <tr key={i} className="border-t border-gray-100">
                              <td className="px-3 py-1.5">{p.nombre}</td>
                              <td className="px-3 py-1.5 font-mono text-xs">{p.cuil}</td>
                              <td className="px-3 py-1.5 font-mono text-xs">{p.cbu}</td>
                              <td className="px-3 py-1.5 font-semibold">${p.importe.toLocaleString("es-AR", { minimumFractionDigits: 2 })}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-gray-300 bg-gray-50">
                            <td colSpan={3} className="px-3 py-2 font-bold text-right">Total:</td>
                            <td className="px-3 py-2 font-bold">${bancoPreview.reduce((s, p) => s + p.importe, 0).toLocaleString("es-AR", { minimumFractionDigits: 2 })}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <Btn onClick={generarArchivoBanco} disabled={!bancoFile || !bancoFecha}>
                      📥 Descargar Archivo Banco
                    </Btn>
                  </>
                )}
                {bancoEfectivo.length > 0 && (
                  <div className="mt-6">
                    <h3 className="font-bold text-[#1e293b] mb-3">💵 Pagos en Efectivo / Otros ({bancoEfectivo.length})</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                          <tr>{["Nombre", "Forma de Pago", "Importe"].map(h => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
                        </thead>
                        <tbody>
                          {bancoEfectivo.map((p, i) => (
                            <tr key={i} className="border-t border-gray-100">
                              <td className="px-3 py-1.5">{p.nombre}</td>
                              <td className="px-3 py-1.5 text-gray-500">{p.formaPago || "—"}</td>
                              <td className="px-3 py-1.5 font-semibold">${p.importe.toLocaleString("es-AR", { minimumFractionDigits: 2 })}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-gray-300 bg-gray-50">
                            <td colSpan={2} className="px-3 py-2 font-bold text-right">Total:</td>
                            <td className="px-3 py-2 font-bold">${bancoEfectivo.reduce((s, p) => s + p.importe, 0).toLocaleString("es-AR", { minimumFractionDigits: 2 })}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          );
        })()}

        {/* ===== RECIBOS ===== */}
        {seccion === "recibos" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">🖨️ Emisión de Recibos en PDF</h1>
            {!periodos.length ? (
              <Card><p className="text-gray-500">No hay liquidaciones cargadas todavía. Primero cargá al menos un Excel en &apos;Cargar Excel&apos;.</p></Card>
            ) : (
              <Card>
                <p className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg mb-4">Seleccioná una o más liquidaciones. Los conceptos se agruparán por empleado en un solo recibo.</p>
                <div className="mb-4">
                  <Label>Liquidaciones a incluir</Label>
                  <Input placeholder="Filtrar por período o año..." className="mb-2" onChange={e => {
                    const v = e.target.value.toLowerCase();
                    const list = document.getElementById("periodos-list");
                    if (list) list.querySelectorAll("label").forEach(l => {
                      (l as HTMLElement).style.display = l.textContent?.toLowerCase().includes(v) ? "" : "none";
                    });
                  }} />
                  <div id="periodos-list" className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto p-2 space-y-1">
                    {periodos.map(p => (
                      <label key={p} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
                        <input type="checkbox" checked={periodosSel.includes(p)} onChange={e => setPeriodosSel(prev => e.target.checked ? [...prev, p] : prev.filter(x => x !== p))} />
                        {p}
                      </label>
                    ))}
                  </div>
                  {periodosSel.length > 0 && <p className="text-xs text-blue-600 mt-1">Seleccionados: {periodosSel.join(", ")}</p>}
                </div>

                {/* Filtro de emisión */}
                <div className="mb-4">
                  <Label>¿A quién emitir?</Label>
                  <div className="flex gap-2 mt-1 mb-3">
                    {(["todos", "sector", "persona"] as const).map(op => (
                      <button key={op} onClick={() => { setReciboFiltroTipo(op); setReciboFiltroSector(""); setReciboFiltroCuil(""); }}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${reciboFiltroTipo === op ? "bg-[#1e293b] text-white border-[#1e293b]" : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"}`}>
                        {op === "todos" ? "Todos" : op === "sector" ? "Por sector" : "Por persona"}
                      </button>
                    ))}
                  </div>
                  {reciboFiltroTipo === "sector" && (
                    <select value={reciboFiltroSector} onChange={e => setReciboFiltroSector(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                      <option value="">— Seleccioná un sector —</option>
                      {sectores.map(s => <option key={s.id} value={s.nombre}>{s.nombre}</option>)}
                    </select>
                  )}
                  {reciboFiltroTipo === "persona" && (
                    <AsoSearch asociados={asociados} value={reciboFiltroCuil} onChange={setReciboFiltroCuil} label="Asociado" />
                  )}
                </div>

                {/* Preview */}
                {periodosSel.length > 0 && (
                  <div className="mb-4">
                    <Btn variant="secondary" onClick={previewRecibos} disabled={reciboPreviewLoading}>
                      {reciboPreviewLoading ? "Consultando..." : "🔍 Ver cuántos empleados incluye"}
                    </Btn>
                    {reciboPreview && (
                      <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
                        <p className="font-semibold text-blue-800 mb-1">Vista previa: <span className="text-lg">{reciboPreview.total_cuils}</span> empleados en el ZIP</p>
                        <div className="grid grid-cols-2 gap-1 text-blue-700 text-xs">
                          {Object.entries(reciboPreview.por_sector || {}).sort(([,a],[,b]) => b.cantidad - a.cantidad).map(([sec, d]) => (
                            <span key={sec}>{sec}: <b>{d.cantidad}</b></span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="mb-4">
                  <Label>Fecha de emisión</Label><Input type="date" value={fechaEm} onChange={e => setFechaEm(e.target.value)} />
                </div>
                <Btn onClick={generarRecibos} disabled={!periodosSel.length || genRecibos || (reciboFiltroTipo === "sector" && !reciboFiltroSector) || (reciboFiltroTipo === "persona" && !reciboFiltroCuil)}>
                  {genRecibos ? "Generando..." : "🖨️ Generar Recibos PDF"}
                </Btn>
              </Card>
            )}
          </div>
        )}

        {/* ===== CONFIG ===== */}
        {seccion === "config" && session.rol === "admin" && (
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] mb-4">🔧 Configuración</h1>
            <h3 className="font-bold mb-3">Gestión de Sectores</h3>
            <p className="text-sm text-gray-500 mb-4">Los sectores que cargues acá van a aparecer como opciones al crear o modificar un asociado.</p>
            <div className="grid grid-cols-3 gap-6">
              <div className="col-span-2">
                <div className="bg-white rounded-xl shadow overflow-hidden">
                  {sectores.map(s => (
                    <div key={s.id} className="flex items-center justify-between px-4 py-3 border-b border-gray-100 last:border-0">
                      <span className="text-sm">{s.nombre}</span>
                      <button onClick={async () => {
                        await fetch("/api/sectores", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: s.id }) });
                        loadBase();
                      }} className="text-red-400 hover:text-red-600 text-xs">🗑️</button>
                    </div>
                  ))}
                  {!sectores.length && <div className="px-4 py-6 text-center text-gray-400 text-sm">No hay sectores cargados.</div>}
                </div>
              </div>
              <Card>
                <Label>Nombre del sector</Label>
                <Input value={nuSector} onChange={e => setNuSector(e.target.value)} className="mb-3" />
                <Btn onClick={async () => {
                  if (!nuSector) return;
                  const r = await fetch("/api/sectores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombre: nuSector }) });
                  const d = await r.json();
                  setMsg({ text: d.error || `Sector '${nuSector}' agregado.`, ok: !d.error });
                  if (!d.error) { setNuSector(""); loadBase(); }
                }}>➕ Agregar</Btn>
              </Card>
            </div>
          </div>
        )}
      </main>

      {/* ===== MODAL LEGAJO ===== */}
      {legajoCuil && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center overflow-y-auto py-8 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-[#1e293b]">📋 Legajo del Asociado</h2>
              <button onClick={() => { setLegajoCuil(null); setLegajoData({ aso: null, prestamos: [], sanciones: [], medico: [], caps: [] }); }} className="text-gray-400 hover:text-gray-700 text-xl font-bold">✕</button>
            </div>
            {legajoCargando ? (
              <div className="p-10 text-center text-gray-400">Cargando...</div>
            ) : legajoData.aso ? (() => {
              const a = legajoData.aso!;
              return (
                <div className="p-6 space-y-5">
                  {/* Datos personales */}
                  <div>
                    <h3 className="font-bold text-[#1e293b] mb-3 text-sm uppercase tracking-wide text-gray-500">Datos personales</h3>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                      {[
                        ["Nombre", a.nombre_completo],
                        ["CUIL", a.cuil],
                        ["DNI", a.dni],
                        ["Nro Asociado", a.nro_asociado],
                        ["Nro Legajo", a.nro_legajo],
                        ["Sector", a.sector],
                        ["Categoría", a.categoria],
                        ["Fecha Ingreso", a.fecha_ingreso],
                        ["Fecha Nacimiento", a.fecha_nacimiento],
                        ["Estado Civil", a.estado_civil],
                        ["Hijos", a.hijos != null ? String(a.hijos) : null],
                        ["Domicilio", a.domicilio],
                        ["Localidad", a.localidad],
                        ["Provincia", a.provincia],
                        ["Teléfono", a.telefono],
                        ["Estado", a.activo !== false ? "Activo" : `Baja (${a.fecha_salida || ""})`],
                      ].filter(([,v]) => v).map(([k, v]) => (
                        <div key={k as string} className="flex gap-2">
                          <span className="text-gray-500 w-36 shrink-0">{k}:</span>
                          <span className="font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Préstamos */}
                  <div>
                    <h3 className="font-bold text-sm uppercase tracking-wide text-gray-500 mb-2">Préstamos ({legajoData.prestamos.length})</h3>
                    {legajoData.prestamos.length === 0 ? <p className="text-sm text-gray-400">Sin préstamos.</p> : (
                      <table className="w-full text-sm border rounded-lg overflow-hidden">
                        <thead className="bg-gray-50"><tr>{["Fecha","Monto","Cuotas","Cuotas pend."].map(h => <th key={h} className="text-left px-3 py-2 text-gray-600">{h}</th>)}</tr></thead>
                        <tbody>{legajoData.prestamos.map(p => (
                          <tr key={p.id} className="border-t border-gray-100">
                            <td className="px-3 py-1.5">{p.fecha_otorgamiento}</td>
                            <td className="px-3 py-1.5">${fmt(p.monto_total)}</td>
                            <td className="px-3 py-1.5">{p.cantidad_cuotas}</td>
                            <td className="px-3 py-1.5">{(p.prestamos_cuotas || []).filter(c => c.estado === "Pendiente").length}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    )}
                  </div>

                  {/* Sanciones */}
                  <div>
                    <h3 className="font-bold text-sm uppercase tracking-wide text-gray-500 mb-2">Sanciones ({legajoData.sanciones.length})</h3>
                    {legajoData.sanciones.length === 0 ? <p className="text-sm text-gray-400">Sin sanciones.</p> : (
                      <table className="w-full text-sm border rounded-lg overflow-hidden">
                        <thead className="bg-gray-50"><tr>{["Tipo","Desde","Hasta","Motivo"].map(h => <th key={h} className="text-left px-3 py-2 text-gray-600">{h}</th>)}</tr></thead>
                        <tbody>{legajoData.sanciones.map(s => (
                          <tr key={s.id} className="border-t border-gray-100">
                            <td className="px-3 py-1.5">{s.tipo}</td>
                            <td className="px-3 py-1.5">{s.fecha_desde}</td>
                            <td className="px-3 py-1.5">{s.fecha_hasta}</td>
                            <td className="px-3 py-1.5 text-gray-600">{s.motivo}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    )}
                  </div>

                  {/* Capacitaciones */}
                  <div>
                    <h3 className="font-bold text-sm uppercase tracking-wide text-gray-500 mb-2">Capacitaciones ({legajoData.caps.length})</h3>
                    {legajoData.caps.length === 0 ? <p className="text-sm text-gray-400">Sin capacitaciones.</p> : (
                      <table className="w-full text-sm border rounded-lg overflow-hidden">
                        <thead className="bg-gray-50"><tr>{["Título","Fecha","Hs","Resultado"].map(h => <th key={h} className="text-left px-3 py-2 text-gray-600">{h}</th>)}</tr></thead>
                        <tbody>{legajoData.caps.map(c => (
                          <tr key={c.id} className="border-t border-gray-100">
                            <td className="px-3 py-1.5">{c.titulo}</td>
                            <td className="px-3 py-1.5">{c.fecha}</td>
                            <td className="px-3 py-1.5">{c.duracion_hs || "-"}</td>
                            <td className="px-3 py-1.5">{c.resultado || "-"}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    )}
                  </div>

                  {/* Historial médico */}
                  <div>
                    <h3 className="font-bold text-sm uppercase tracking-wide text-gray-500 mb-2">Inasistencias Médicas ({legajoData.medico.length})</h3>
                    {legajoData.medico.length === 0 ? <p className="text-sm text-gray-400">Sin inasistencias.</p> : (
                      <table className="w-full text-sm border rounded-lg overflow-hidden">
                        <thead className="bg-gray-50"><tr>{["Desde","Hasta","Motivo"].map(h => <th key={h} className="text-left px-3 py-2 text-gray-600">{h}</th>)}</tr></thead>
                        <tbody>{legajoData.medico.map(m => (
                          <tr key={m.id} className="border-t border-gray-100">
                            <td className="px-3 py-1.5">{m.fecha_desde}</td>
                            <td className="px-3 py-1.5">{m.fecha_hasta}</td>
                            <td className="px-3 py-1.5 text-gray-600">{m.motivo}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    )}
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Btn variant="secondary" onClick={() => { setLegajoCuil(null); setLegajoData({ aso: null, prestamos: [], sanciones: [], medico: [], caps: [] }); }}>Cerrar</Btn>
                    <Btn onClick={() => { setEditAso(a); setAsoTab("buscar"); setSeccion("asociados"); setLegajoCuil(null); setLegajoData({ aso: null, prestamos: [], sanciones: [], medico: [], caps: [] }); }}>✏️ Editar este asociado</Btn>
                  </div>
                </div>
              );
            })() : <div className="p-10 text-center text-gray-400">No se encontraron datos.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function AsoSearch({ asociados, value, onChange, label = "Asociado" }: {
  asociados: Asociado[];
  value: string;
  onChange: (cuil: string) => void;
  label?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const selected = asociados.find(a => a.cuil === value);
  const results = q.trim()
    ? asociados.filter(a =>
        a.nombre_completo.toLowerCase().includes(q.toLowerCase()) ||
        a.cuil.includes(q)
      ).slice(0, 15)
    : [];

  return (
    <div className="relative">
      <Label>{label}</Label>
      <div className="flex gap-2 items-center">
        <Input
          placeholder="Buscar por nombre o CUIL..."
          value={open ? q : (selected ? `${selected.nombre_completo} — ${selected.cuil}` : "")}
          onFocus={() => { setOpen(true); setQ(""); }}
          onChange={e => setQ(e.target.value)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {value && (
          <button type="button" onClick={() => { onChange(""); setQ(""); }}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none flex-shrink-0 px-1" title="Limpiar">
            ✕
          </button>
        )}
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-50 left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto mt-1">
          {results.map(a => (
            <button
              key={a.cuil}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 border-b border-gray-100 last:border-0"
              onMouseDown={() => { onChange(a.cuil); setOpen(false); setQ(""); }}
            >
              <span className="font-medium">{a.nombre_completo}</span>
              <span className="text-gray-400 ml-2 text-xs">{a.cuil}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AsoForm({ sectores, categorias, inicial, onSave }: {
  sectores: Sector[];
  categorias: string[];
  inicial: Partial<Asociado>;
  onSave: (datos: Partial<Asociado>) => Promise<void>;
}) {
  const [form, setForm] = useState<Partial<Asociado>>(inicial);
  const f = (k: keyof Asociado) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="grid grid-cols-2 gap-4">
      <div><Label>CUIL *</Label><Input value={form.cuil || ""} onChange={f("cuil")} /></div>
      <div><Label>Nro Asociado</Label><Input value={form.nro_asociado || ""} onChange={f("nro_asociado")} /></div>
      <div><Label>Nro Legajo</Label><Input value={form.nro_legajo || ""} onChange={f("nro_legajo")} /></div>
      <div><Label>Nombre Completo *</Label><Input value={form.nombre_completo || ""} onChange={f("nombre_completo")} /></div>
      <div><Label>DNI</Label><Input value={form.dni || ""} onChange={f("dni")} /></div>
      <div><Label>Teléfono</Label><Input value={form.telefono || ""} onChange={f("telefono")} /></div>
      <div><Label>Domicilio</Label><Input value={form.domicilio || ""} onChange={f("domicilio")} /></div>
      <div><Label>Localidad</Label><Input value={form.localidad || ""} onChange={f("localidad")} /></div>
      <div><Label>Provincia</Label><Input value={form.provincia || ""} onChange={f("provincia")} /></div>
      <div><Label>Sector</Label>
        {sectores.length ? (
          <select className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white" value={form.sector || ""} onChange={f("sector")}>
            <option value="">-- Seleccioná --</option>
            {sectores.map(s => <option key={s.id} value={s.nombre}>{s.nombre}</option>)}
          </select>
        ) : <Input value={form.sector || ""} onChange={f("sector")} />}
      </div>
      <div><Label>Categoría</Label>
        {categorias.length ? (
          <select className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white" value={form.categoria || ""} onChange={f("categoria")}>
            <option value="">-- Seleccioná --</option>
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : <Input value={form.categoria || ""} onChange={f("categoria")} />}
      </div>
      <div><Label>Fecha de Ingreso</Label><Input type="date" value={form.fecha_ingreso || ""} onChange={f("fecha_ingreso")} /></div>
      <div><Label>Fecha de Nacimiento</Label><Input type="date" value={form.fecha_nacimiento || ""} onChange={f("fecha_nacimiento")} /></div>
      <div>
        <Label>Fecha de Salida (baja)</Label>
        <div className="flex gap-2 items-center">
          <Input type="date" value={form.fecha_salida || ""} onChange={f("fecha_salida")} />
          {form.fecha_salida && (
            <button type="button" onClick={() => setForm(prev => ({ ...prev, fecha_salida: "" }))}
              className="px-2 py-2 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 text-xs font-semibold whitespace-nowrap">
              ✅ Reactivar
            </button>
          )}
        </div>
        {form.fecha_salida
          ? <p className="text-xs text-amber-600 mt-1">⚠️ Al guardar se marcará como inactivo</p>
          : <p className="text-xs text-green-600 mt-1">✅ Sin fecha de salida = Activo</p>
        }
      </div>
      <div><Label>Estado Civil</Label>
        <select className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-blue-400"
          value={form.estado_civil || ""} onChange={f("estado_civil")}>
          <option value="">-- Seleccioná --</option>
          {["Soltero/a","Casado/a","Divorciado/a","Viudo/a","Unión convivencial"].map(e => <option key={e}>{e}</option>)}
        </select>
      </div>
      <div><Label>Cantidad de Hijos</Label>
        <Input type="number" min={0} max={20} value={form.hijos ?? ""} onChange={e => setForm(prev => ({ ...prev, hijos: e.target.value === "" ? undefined : Number(e.target.value) }))} placeholder="0" />
      </div>
      <div className="col-span-2">
        <button
          className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 rounded-lg font-semibold transition-colors"
          onClick={() => { if (!form.cuil || !form.nombre_completo) return; onSave(form); }}
        >💾 Guardar Asociado</button>
      </div>
    </div>
  );
}
