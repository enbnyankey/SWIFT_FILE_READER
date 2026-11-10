"use client";

import { useState, useEffect } from "react";
import {
  Settings,
  Mail,
  Printer,
  Bell,
  Shield,
  Folder,
  Globe,
  Users,
  Key,
  Save,
  RefreshCw,
  Check,
  Plus,
  Edit2,
  Trash2,
  X,
} from "lucide-react";
import { API_BASE_URL, authFetch } from "../../lib/api";
import { toast as notify } from "react-toastify";
import { ArrowRightLeft, FileText, Lock, Server } from "lucide-react";
import { useRole } from "../../lib/useRole";
import AdminSystemPanel from "../components/AdminSystemPanel";
import AdminUsersPanel from "../components/AdminUsersPanel";
import AdminAutomationPanel from "../components/AdminAutomationPanel";
import { ActionBar, Button, EmptyState, Page, Panel, SelectInput, StatusPill, TABLE, TONES } from "../components/ui";

export default function SetupPage() {
  const [saveStatus, setSaveStatus] = useState("idle");
  const [activeTab, setActiveTab] = useState("folders1");
  const role = useRole();
  const [configurationName, setConfigurationName] = useState("");
  const [sourcePath, setSourcePath] = useState("");
  const [sourceType, setSourceType] = useState("Local");
  const [storageType, setStorageType] = useState("Local");
  const [destinationPath, setDestinationPath] = useState("");
  const [destinationType, setDestinationType] = useState("Local");
  const [backupType, setBackupType] = useState("Local");
  const [backupPath, setBackupPath] = useState("");
  const [allowedExtensions, setAllowedExtensions] = useState([
    "xml",
    "pacs",
    "camf",
  ]);
  const [newExtension, setNewExtension] = useState("");
  const [editingPathId, setEditingPathId] = useState(null);
  const [lastConfigCheck, setLastConfigCheck] = useState(null);
  const [systemStatus, setSystemStatus] = useState("All services active");
  const [isSystemActive, setIsSystemActive] = useState(true);
  const [collaboratorCount, setCollaboratorCount] = useState(0);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [modal, setModal] = useState({ show: false, message: "", type: "success" });

  const [pathRows, setPathRows] = useState([
    { id: 1, function: "SOURCE", path: sourcePath, storageType: sourceType },
    {
      id: 2,
      function: "DESTINATION",
      path: destinationPath,
      storageType: destinationType,
    },
    { id: 3, function: "BACKUP", path: backupPath, storageType: backupType },
  ]);
  const [printers, setPrinters] = useState([]);

  useEffect(() => {
    const fetchSystemStatus = async () => {
      try {
        const response = await authFetch(
          `${API_BASE_URL}/system/getSystemStatus`,
        );
        if (!response.ok) {
          console.error("Response status:", response.status);
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const text = await response.text();
        console.log("Raw response:", text);
        if (!text) {
          throw new Error("Empty response from server");
        }
        const data = JSON.parse(text);
        console.log("Fetched system status:", data);
        setLastConfigCheck(data.lastConfigCheck);
        setSystemStatus(data.systemStatus || "All services active");
        setCollaboratorCount(data.collaboratorCount || 0);
        setIsSystemActive(data.isActive !== false);
      } catch (error) {
        console.error("Failed to fetch system status:", error);
        setSystemStatus("Connection error");
      }
    };


     const fetchLatestPrintPath = async () => {
      try {
        // Determine endpoint based on active tab
        const endpoint = activeTab === "folders1" 
          ? `${API_BASE_URL}/tbPrintPaths/getLatestPrintPath`
          : `${API_BASE_URL}/mtFileTransfer/getFolderPaths`;
        
        const response = await authFetch(endpoint);
        if (response.ok) {
          const data = await response.json();
          console.log("Fetched print path data:", data);
          
          // Handle both MX and MT response formats
          let pathData;
          if (activeTab === "folders1") {
            pathData = data.printPath || data;
          } else {
            // MT endpoint returns { data: [], lastUpdated: {...} }
            pathData = data.lastUpdated || (data.data && data.data[0]) || data;
          }
          
          if (pathData) {
            const sourcePath = pathData.source_path || "";
            const sourceType = (pathData.source_path_type || "LOCAL").toUpperCase();
            const destPath = pathData.destination_path || "";
            const destType = (pathData.destination_path_type || "LOCAL").toUpperCase();
            const bkupPath = pathData.backup_path || "";
            const bkupType = (pathData.backup_path_type || "LOCAL").toUpperCase();
            
            setConfigurationName(pathData.configuration_name || "");
            setSourcePath(sourcePath);
            setSourceType(sourceType);
            setDestinationPath(destPath);
            setDestinationType(destType);
            setBackupPath(bkupPath);
            setBackupType(bkupType);
            // Only update extensions if API returns a non-empty array, otherwise keep defaults
            if (pathData.allowed_extensions && Array.isArray(pathData.allowed_extensions) && pathData.allowed_extensions.length > 0) {
              setAllowedExtensions(pathData.allowed_extensions);
            }
            // If no extensions returned, keep the current state (don't reset to empty)
            // Update pathRows with fetched data
            setPathRows([
              { id: 1, function: "SOURCE", path: sourcePath, storageType: sourceType },
              { id: 2, function: "DESTINATION", path: destPath, storageType: destType },
              { id: 3, function: "BACKUP", path: bkupPath, storageType: bkupType },
            ]);
          }
        }
      } catch (error) {
        console.error("Failed to fetch print path:", error);
      }
    };


       const fetchLastTwoPrinters = async () => {
      try {
        const response = await authFetch(
          `${API_BASE_URL}/tbPrinters/getLastTwoPrinters`,
        );
        if (response.ok) {
          const data = await response.json();
          console.log("Fetched last two printers:", data);
          if (data.printers && data.printers.length > 0) {
            const printersList = data.printers.map((printer) => ({
              id: printer.printer_id,
              name: printer.printer_name,
              address: printer.printer_ip,
              model: printer.printer_model,
              isDefault: Boolean(printer.is_default),
              status: printer.status,
              createdAt: printer.created_at,
            }));
            setPrinters(printersList);
          }
        }
      } catch (error) {
        console.error("Failed to fetch printers:", error);
      }
    };
    // Only the MX / MT setup tabs edit folders and printers; the System and Users tabs load their own data.
    if (activeTab !== "folders1" && activeTab !== "folders2") return;
    fetchLastTwoPrinters();
    fetchLatestPrintPath();
    fetchSystemStatus();
  }, [activeTab]);



  const handleDiscardChanges = () => {
    console.log("Changes discarded");
  };

  const addExtension = () => {
    if (newExtension && !allowedExtensions.includes(newExtension)) {
      setAllowedExtensions([...allowedExtensions, newExtension]);
      setNewExtension("");
    }
  };

  const removeExtension = (ext) => {
    setAllowedExtensions(allowedExtensions.filter((e) => e !== ext));
  };

  const addPathRow = () => {
    const newId = Math.max(...pathRows.map((r) => r.id), 0) + 1;
    setPathRows([
      ...pathRows,
      { id: newId, function: "", path: "", storageType: "Local" },
    ]);
  };

  const updatePathRow = (id, field, value) => {
    setPathRows(
      pathRows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const deletePathRow = (id) => {
    setPathRows(pathRows.filter((row) => row.id !== id));
  };

  // Printer add/edit form (the old button inserted a blank "New Printer" with no address).
  const EMPTY_PRINTER_FORM = { open: false, id: null, name: "", address: "", model: "", isDefault: false, saving: false };
  const [printerForm, setPrinterForm] = useState(EMPTY_PRINTER_FORM);

  const addPrinter = () => setPrinterForm({ ...EMPTY_PRINTER_FORM, open: true });

  const editPrinter = (printer) =>
    setPrinterForm({
      open: true,
      id: printer.id,
      name: printer.name || "",
      address: printer.address || "",
      model: printer.model || "",
      isDefault: Boolean(printer.isDefault),
      saving: false,
    });

  const closePrinterForm = () => setPrinterForm(EMPTY_PRINTER_FORM);

  // Ask the server to contact the printer over IPP and report what happened.
  const [testingPrinter, setTestingPrinter] = useState(null); // printer id or "form"
  const testPrinter = async (address, key) => {
    if (!String(address || "").trim()) {
      setModal({ show: true, message: "Enter a printer address first.", type: "error" });
      return;
    }
    setTestingPrinter(key);
    try {
      const response = await authFetch(`${API_BASE_URL}/tbPrinters/testPrinter`, {
        method: "POST",
        body: JSON.stringify({ printerUrl: address }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.reachable) {
        const details = [data.model || data.printerName, data.state ? `state: ${data.state}` : null].filter(Boolean).join(" · ");
        setModal({ show: true, message: `Printer reachable at ${data.printerUrl}${details ? ` — ${details}` : ""}`, type: "success" });
      } else {
        setModal({ show: true, message: data.errorMessage || `Printer test failed (${response.status})`, type: "error" });
      }
    } catch (error) {
      setModal({ show: true, message: `Printer test failed: ${error.message}`, type: "error" });
    } finally {
      setTestingPrinter(null);
    }
  };

  const savePrinter = async (event) => {
    event?.preventDefault();
    const name = printerForm.name.trim();
    if (!name) {
      setModal({ show: true, message: "Printer name is required.", type: "error" });
      return;
    }
    const isEdit = printerForm.id !== null;
    setPrinterForm((current) => ({ ...current, saving: true }));
    try {
      const response = await authFetch(
        isEdit ? `${API_BASE_URL}/tbPrinters/updatePrinter/${printerForm.id}` : `${API_BASE_URL}/tbPrinters/addNewPrinter`,
        {
          method: isEdit ? "PUT" : "POST",
          body: JSON.stringify({
            printerName: name,
            printerUrl: printerForm.address.trim(),
            printer_model: printerForm.model.trim(),
            isDefault: printerForm.isDefault,
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.errorMessage || data.message || response.statusText);
      }
      const saved = {
        id: data.printer?.printer_id ?? printerForm.id,
        name: data.printer?.printer_name ?? name,
        address: data.printer?.printer_ip ?? printerForm.address.trim(),
        model: data.printer?.printer_model ?? printerForm.model.trim(),
        isDefault: Boolean(data.printer?.is_default ?? printerForm.isDefault),
        status: data.printer?.status,
        createdAt: data.printer?.created_at,
      };
      setPrinters((current) => (isEdit ? current.map((p) => (p.id === saved.id ? { ...p, ...saved } : p)) : [saved, ...current]));
      setModal({ show: true, message: isEdit ? `Printer "${saved.name}" updated.` : `Printer "${saved.name}" added.`, type: "success" });
      closePrinterForm();
    } catch (error) {
      setPrinterForm((current) => ({ ...current, saving: false }));
      setModal({ show: true, message: `Couldn't save printer: ${error.message}`, type: "error" });
    }
  };

  const updatePrinter = (id, field, value) => {
    setPrinters(
      printers.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    );
  };

  const deletePrinter = async (id) => {
    try {
      const response = await authFetch(
        `${API_BASE_URL}/tbPrinters/deletePrinter/${id}`,
        {
          method: "DELETE",
        },
      );

      if (response.ok) {
        console.log("Printer deleted successfully");
        setPrinters(printers.filter((p) => p.id !== id));
      } else {
        console.error("Failed to delete printer:", response.statusText);
      }
    } catch (error) {
      console.error("Error deleting printer:", error);
    }
  };

  const getPathPlaceholder = (functionType) => {
    switch (functionType) {
      case "SOURCE":
        return "Enter source directory path...";
      case "DESTINATION":
        return "Enter destination directory path...";
      case "BACKUP":
        return "Enter backup directory path...";
      default:
        return "Enter path...";
    }
  };

  const tabs = [
    { id: "folders1", label: "MX setup", icon: Folder },
    { id: "folders2", label: "MT setup", icon: Folder },
    { id: "automation", label: "Automation", icon: Settings },
    { id: "system", label: "System", icon: Server },
    { id: "users", label: "Users", icon: Users },
    // { id: 'general', label: 'General', icon: Settings },
    // { id: 'email', label: 'Email', icon: Mail },
    // { id: 'printing', label: 'Printing', icon: Printer },
    // { id: 'notifications', label: 'Notifications', icon: Bell },
    // { id: 'security', label: 'Security', icon: Shield },
    // { id: 'folders', label: 'Folders', icon: Folder },
  ];

  const addNewPrintPath = async () => {
    setSaveStatus("saving");
    try {
      // Sync pathRows to individual state variables before saving
      const sourceRow = pathRows.find(row => row.function === "SOURCE");
      const destinationRow = pathRows.find(row => row.function === "DESTINATION");
      const backupRow = pathRows.find(row => row.function === "BACKUP");
      
      console.log("pathRows:", pathRows);
      console.log("sourceRow:", sourceRow);
      console.log("destinationRow:", destinationRow);
      console.log("backupRow:", backupRow);

      const newPrintPath = activeTab === "folders1" ? {
        configurationName: configurationName,
        allowedExtensions: Array.isArray(allowedExtensions) ? allowedExtensions : [],
        sourcePath: sourceRow?.path || "",
        sourcePathType: (sourceRow?.storageType || "Local").toUpperCase(),
        sourcePathCredentials: null,
        destinationPath: destinationRow?.path || "",
        destinationPathType: (destinationRow?.storageType || "Local").toUpperCase(),
        destinationPathCredentials: null,
        backupPath: backupRow?.path || "",
        backupPathType: (backupRow?.storageType || "Local").toUpperCase(),
        backupPathCredentials: null,
      } : {
        configuration_name: configurationName,
        allowed_extensions: Array.isArray(allowedExtensions) ? allowedExtensions : [],
        source_path: sourceRow?.path || "",
        source_path_type: (sourceRow?.storageType || "Local").toLowerCase(),
        source_path_credentials: null,
        destination_path: destinationRow?.path || "",
        destination_path_type: (destinationRow?.storageType || "Local").toLowerCase(),
        destination_path_credentials: null,
        backup_path: backupRow?.path || "",
        backup_path_type: (backupRow?.storageType || "Local").toLowerCase(),
        backup_path_credentials: null,
      };
      
      console.log("Sending payload:", newPrintPath);
      
      // Validate required fields based on active tab
      if (activeTab === "folders1") {
        // MX validation (camelCase)
        if (!newPrintPath.configurationName) {
          throw new Error("Configuration name is required");
        }
        if (!newPrintPath.sourcePath) {
          throw new Error("Source path is required");
        }
        if (!newPrintPath.destinationPath) {
          throw new Error("Destination path is required");
        }
      } else {
        // MT validation (snake_case)
        if (!newPrintPath.configuration_name) {
          throw new Error("Configuration name is required");
        }
        if (!newPrintPath.source_path) {
          throw new Error("Source path is required");
        }
        if (!newPrintPath.destination_path) {
          throw new Error("Destination path is required");
        }
      }

      const response = await authFetch(
        activeTab === "folders1"
          ? `${API_BASE_URL}/tbPrintPaths/addNewPrintPath`
          : `${API_BASE_URL}/mtFileTransfer/createFolderPaths`,
        {
          method: "POST",
          body: JSON.stringify(newPrintPath),
        },
      );

      if (response.ok) {
        const data = await response.json();
        console.log("Print path added successfully:", data);
        setSaveStatus("saved");
        setModal({
          show: true,
          message: "Print path added successfully!",
          type: "success"
        });
        setTimeout(() => setSaveStatus("idle"), 2000);
      } else {
        // Show the server's own explanation (e.g. which folder it couldn't reach), not just "Internal Server Error".
        let detail = response.statusText;
        try {
          const errorBody = await response.json();
          detail = errorBody.errorMessage || errorBody.message || detail;
        } catch (_) {
          // response had no JSON body
        }
        setSaveStatus("idle");
        setModal({
          show: true,
          message: "Failed to add print path: " + detail,
          type: "error"
        });
        console.error("Failed to add print path:", detail);
      }
    } catch (error) {
      setSaveStatus("idle");
      setModal({
        show: true,
        message: "Error adding print path: " + error.message,
        type: "error"
      });
      console.error("Error adding new print path:", error);
    }
  };

  // Show save results as toasts (react-toastify) instead of a blocking popup.
  useEffect(() => {
    if (!modal.show) return;
    if (modal.type === "success") {
      notify.success(modal.message);
    } else {
      notify.error(modal.message, { autoClose: 8000 });
    }
    setModal((current) => ({ ...current, show: false }));
  }, [modal.show]); // eslint-disable-line react-hooks/exhaustive-deps

  const isMx = activeTab === "folders1";
  const systemTone = isMx ? "info" : "violet";
  const FIELD =
    "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10";
  const SELECT =
    "h-9 cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2.5 text-sm font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10";
  const FUNCTION_TONE = { SOURCE: "info", DESTINATION: "success", BACKUP: "pending" };

  // Same form for both MX and MT setup; the Save handler uses activeTab to decide which config it saves.
  const configForm = (
    <div className="space-y-6">
      {/* General Information */}
      <Panel title="General information" subtitle="Name this route and choose which files it picks up" icon={Settings} tone={systemTone} bodyClassName="p-5" delay="80ms">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label htmlFor="configurationName" className="mb-1.5 block text-sm font-medium text-slate-700">
              Configuration name
            </label>
            <input
              id="configurationName"
              type="text"
              value={configurationName}
              onChange={(e) => setConfigurationName(e.target.value)}
              placeholder="Enter configuration name"
              className={FIELD}
            />
            <p className="mt-1.5 text-xs text-slate-500">A unique identifier for this file transfer process.</p>
          </div>

          <div>
            <label htmlFor="newExtension" className="mb-1.5 block text-sm font-medium text-slate-700">
              Allowed extensions
            </label>
            <div className="flex min-h-10 flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition focus-within:border-[#000083] focus-within:ring-4 focus-within:ring-[#000083]/10 hover:border-slate-300">
              {allowedExtensions.map((ext) => (
                <span key={ext} className="inline-flex items-center gap-1.5 rounded-md bg-[#eef1fb] py-1 pl-2.5 pr-1.5 text-xs font-semibold text-[#000083]">
                  {ext}
                  <button
                    type="button"
                    onClick={() => removeExtension(ext)}
                    aria-label={`Remove ${ext}`}
                    className="rounded p-0.5 text-[#000083]/60 transition-colors hover:bg-white hover:text-[#000083]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                id="newExtension"
                type="text"
                value={newExtension}
                onChange={(e) => setNewExtension(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && addExtension()}
                placeholder="Add extension…"
                className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">Press Enter to add. Files without these extensions will be ignored.</p>
          </div>
        </div>
      </Panel>

      {/* Path Configuration */}
      <Panel title="Path configuration" subtitle="Where files are read from, delivered to and backed up" icon={Folder} tone={systemTone} delay="140ms">
        <div className={TABLE.wrap}>
          <table className={TABLE.table}>
            <thead>
              <tr className={TABLE.headRow}>
                <th className={`${TABLE.th} w-48`}>Function</th>
                <th className={TABLE.th}>Directory path</th>
                <th className={`${TABLE.th} w-40`}>Storage type</th>
                <th className={`${TABLE.th} w-28 text-center`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {pathRows.map((row) => {
                const editing = editingPathId === row.id;
                const tone = TONES[FUNCTION_TONE[row.function] || "slate"];
                return (
                  <tr key={row.id} className={`${TABLE.row} ${editing ? "bg-[#f7f8fd]" : ""}`}>
                    <td className={TABLE.td}>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: tone.main }} />
                        <SelectInput
                          size="sm"
                          className="w-40"
                          value={row.function}
                          onChange={(e) => updatePathRow(row.id, "function", e.target.value)}
                          aria-label="Function"
                        >
                          <option value="">Select...</option>
                          <option value="SOURCE">Source</option>
                          <option value="DESTINATION">Destination</option>
                          <option value="BACKUP">Backup</option>
                        </SelectInput>
                      </div>
                    </td>
                    <td className={TABLE.td}>
                      <input
                        type="text"
                        disabled={editingPathId !== row.id}
                        value={row.path}
                        placeholder={getPathPlaceholder(row.function)}
                        onChange={(e) => updatePathRow(row.id, "path", e.target.value)}
                        className={`${FIELD} h-9 font-[ui-monospace,Consolas,monospace] text-[13px] ${editing ? "" : "cursor-not-allowed bg-slate-50 text-slate-500"}`}
                      />
                    </td>
                    <td className={TABLE.td}>
                      <SelectInput
                        size="sm"
                        className="w-32"
                        value={row.storageType}
                        onChange={(e) => updatePathRow(row.id, "storageType", e.target.value)}
                        aria-label="Storage type"
                      >
                        <option>Local</option>
                        <option>Network</option>
                        <option>SSH</option>
                      </SelectInput>
                    </td>
                    <td className={`${TABLE.td} text-center`}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingPathId(editingPathId === row.id ? null : row.id)}
                          aria-label={editing ? "Finish editing path" : "Edit path"}
                          title={editing ? "Done editing" : "Edit path"}
                          className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                            editing ? "bg-[#000083] text-white" : "text-slate-400 hover:bg-[#eef1fb] hover:text-[#000083]"
                          }`}
                        >
                          {editing ? <Check className="h-4 w-4" /> : <Edit2 className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePathRow(row.id)}
                          aria-label="Delete path"
                          title="Delete path"
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Printer Configuration */}
      <Panel
        title="Printer configuration"
        subtitle="Printers that receive files for this route"
        icon={Printer}
        tone={systemTone}
        bodyClassName="p-5"
        delay="200ms"
        actions={
          <Button icon={Plus} onClick={addPrinter}>
            Add printer
          </Button>
        }
      >
        {printers.length === 0 ? (
          <EmptyState icon={Printer} title="No printers configured" text="Add a printer so processed files can be printed.">
            <Button variant="primary" icon={Plus} onClick={addPrinter}>Add printer</Button>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {printers.map((printer, index) => (
              <div key={printer.id} className="group rounded-lg border border-slate-200/80 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-[0_14px_30px_-22px_rgba(15,23,42,0.4)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
                      <Printer className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900" title={printer.name}>{printer.name}</p>
                      <div className="mt-0.5 flex flex-wrap gap-1.5">
                        {index === 0 ? (
                          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">In use</span>
                        ) : null}
                        {printer.isDefault ? (
                          <span className="rounded-md bg-[#eef1fb] px-1.5 py-0.5 text-[11px] font-semibold text-[#000083]">Default</span>
                        ) : null}
                        {printer.status ? <StatusPill status={printer.status} /> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => testPrinter(printer.address, printer.id)}
                      disabled={testingPrinter !== null}
                      title="Check the server can reach this printer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[#000083] transition-colors hover:bg-[#eef1fb] disabled:opacity-60"
                    >
                      {testingPrinter === printer.id ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      {testingPrinter === printer.id ? "Testing…" : "Test"}
                    </button>
                    <button
                      type="button"
                      onClick={() => editPrinter(printer)}
                      aria-label={`Edit ${printer.name}`}
                      title="Edit printer"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-[#eef1fb] hover:text-[#000083]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePrinter(printer.id)}
                      aria-label={`Delete ${printer.name}`}
                      title="Delete printer"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Address</dt>
                    <dd className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-slate-700" title={printer.address}>
                      {printer.address || <span className="font-sans text-amber-600">Not set — printing won&apos;t work</span>}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Model</dt>
                    <dd className="truncate text-slate-700">{printer.model || "—"}</dd>
                  </div>
                  {printer.createdAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500">Added</dt>
                      <dd className="text-slate-700">{new Date(printer.createdAt).toLocaleDateString()}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-slate-500">Files are sent to the most recently added printer (marked “In use”).</p>
      </Panel>

      {/* System Status */}
      <div className={`dash-rise flex flex-wrap items-center justify-between gap-3 rounded-lg border px-5 py-4 ${isSystemActive ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"}`} style={{ animationDelay: "260ms" }}>
        <div className="flex items-center gap-3">
          <span className={`flex h-9 w-9 items-center justify-center rounded-md text-white ${isSystemActive ? "bg-emerald-500" : "bg-red-500"}`}>
            {isSystemActive ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Last configuration check: {lastConfigCheck || "Loading..."}
            </p>
            <p className={`text-xs ${isSystemActive ? "text-slate-600" : "text-red-600"}`} suppressHydrationWarning>
              {systemStatus}
            </p>
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-slate-600" suppressHydrationWarning>
          <Users className="h-3.5 w-3.5" />
          {collaboratorCount} collaborator{collaboratorCount !== 1 ? "s" : ""} have access
        </p>
      </div>
    </div>
  );

  // Setup is for administrators only (the server refuses changes from other users too).
  if (role.checked && !role.isAdmin) {
    return (
      <Page width="narrow">
        <section className="rounded-lg border border-slate-200/80 bg-white px-6 py-14 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Lock className="h-6 w-6" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-slate-900">Administrators only</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            Setup, restart and reset are limited to administrators. Ask an admin to make you one in Setup &gt; Users.
          </p>
        </section>
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <ActionBar
        left={
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" role="tablist" aria-label="Setup type">
            {tabs.map((tab) => {
              const Icon = tab.id === "folders1" ? FileText : tab.id === "folders2" ? ArrowRightLeft : tab.icon;
              const active = activeTab === tab.id;
              const colors = TONES[tab.id === "folders2" ? "violet" : "info"];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-semibold transition-all ${active ? "text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"}`}
                  style={active ? { backgroundColor: colors.main } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        }
        right={
          activeTab === "folders1" || activeTab === "folders2" ? (
          <>
            <Button variant="secondary" onClick={handleDiscardChanges}>
              Discard
            </Button>
            <Button
              variant={saveStatus === "saved" ? "success" : "primary"}
              onClick={addNewPrintPath}
              disabled={saveStatus === "saving"}
              icon={saveStatus === "saving" ? undefined : saveStatus === "saved" ? Check : Save}
            >
              {saveStatus === "saving" ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </>
          ) : null
        }
      />

      {/* Main content — General / Paths / Printers, for MX setup and MT setup */}
      {(activeTab === "folders1" || activeTab === "folders2") && configForm}
      {activeTab === "automation" ? <AdminAutomationPanel /> : null}
      {activeTab === "system" ? <AdminSystemPanel /> : null}
      {activeTab === "users" ? <AdminUsersPanel /> : null}

      {/* Add / edit printer */}
      {printerForm.open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onMouseDown={(e) => e.target === e.currentTarget && !printerForm.saving && closePrinterForm()}
          onKeyDown={(e) => e.key === "Escape" && !printerForm.saving && closePrinterForm()}
        >
          <form onSubmit={savePrinter} className="w-full max-w-md overflow-hidden rounded-lg bg-white shadow-[0_30px_60px_-20px_rgba(15,23,42,0.45)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
                  <Printer className="h-[18px] w-[18px]" />
                </span>
                <h3 className="text-[15px] font-semibold text-slate-900">{printerForm.id !== null ? "Edit printer" : "Add printer"}</h3>
              </div>
              <button type="button" onClick={closePrinterForm} disabled={printerForm.saving} aria-label="Close" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-5">
              <div>
                <label htmlFor="printerName" className="mb-1.5 block text-sm font-medium text-slate-700">Printer name <span className="text-red-500">*</span></label>
                <input id="printerName" autoFocus value={printerForm.name} onChange={(e) => setPrinterForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Operations HP LaserJet" className={FIELD} />
              </div>
              <div>
                <label htmlFor="printerAddress" className="mb-1.5 block text-sm font-medium text-slate-700">Printer address</label>
                <input id="printerAddress" value={printerForm.address} onChange={(e) => setPrinterForm((f) => ({ ...f, address: e.target.value }))} placeholder="e.g. 192.168.1.22 or http://192.168.1.22:631/ipp/print" className={`${FIELD} font-[ui-monospace,Consolas,monospace] text-[13px]`} />
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">The IPP address the server sends print jobs to. An IP on its own also works.</p>
                  <button
                    type="button"
                    onClick={() => testPrinter(printerForm.address, "form")}
                    disabled={testingPrinter !== null || !printerForm.address.trim()}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#000083] hover:underline disabled:opacity-50 disabled:no-underline"
                  >
                    {testingPrinter === "form" ? <RefreshCw className="h-3 w-3 animate-spin" /> : null}
                    {testingPrinter === "form" ? "Testing…" : "Test connection"}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="printerModel" className="mb-1.5 block text-sm font-medium text-slate-700">Model</label>
                <input id="printerModel" value={printerForm.model} onChange={(e) => setPrinterForm((f) => ({ ...f, model: e.target.value }))} placeholder="e.g. HP LaserJet Pro M404" className={FIELD} />
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input type="checkbox" checked={printerForm.isDefault} onChange={(e) => setPrinterForm((f) => ({ ...f, isDefault: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 accent-[#000083]" />
                Mark as default printer
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
              <Button variant="secondary" onClick={closePrinterForm} disabled={printerForm.saving}>Cancel</Button>
              <Button variant="primary" type="submit" disabled={printerForm.saving} icon={printerForm.saving ? undefined : Check}>
                {printerForm.saving ? (<><RefreshCw className="h-4 w-4 animate-spin" />Saving…</>) : printerForm.id !== null ? "Save changes" : "Add printer"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </Page>
  );
}
