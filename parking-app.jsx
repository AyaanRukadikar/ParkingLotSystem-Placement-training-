import { useState, useEffect } from "react";

// ─── Constants ───────────────────────────────────────────────────────────────
const FLOORS = 3;
const SPOTS_PER_FLOOR = 10;
const VEHICLE_TYPES = ["2W", "4W", "EV"];
const SPOT_CONFIG = {
    // floor → [{ type, count }]
    0: [{ type: "2W", count: 4 }, { type: "4W", count: 4 }, { type: "EV", count: 2 }],
    1: [{ type: "2W", count: 3 }, { type: "4W", count: 5 }, { type: "EV", count: 2 }],
    2: [{ type: "2W", count: 2 }, { type: "4W", count: 6 }, { type: "EV", count: 2 }],
};
const PRICING = { "2W": 10, "4W": 20, "EV": 15 }; // ₹ per hour
const TYPE_LABEL = { "2W": "Two-Wheeler", "4W": "Four-Wheeler", "EV": "Electric" };
const TYPE_ICON = { "2W": " ", "4W": " ", "EV": " " };
const TYPE_COLOR = {
    "2W": { bg: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8" },
    "4W": { bg: "#F0FDF4", border: "#BBF7D0", text: "#15803D" },
    "EV": { bg: "#FFF7ED", border: "#FED7AA", text: "#C2410C" },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function buildInitialLot() {
    const lot = {};
    for (let f = 0; f < FLOORS; f++) {
        lot[f] = [];
        let spotId = 0;
        for (const { type, count } of SPOT_CONFIG[f]) {
            for (let i = 0; i < count; i++) {
                lot[f].push({ spotId: spotId++, type, occupied: false, ticketId: null });
            }
        }
    }
    return lot;
}

function generateTicketId() {
    return "TKT-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

function formatDuration(ms) {
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins} min`;
    const hrs = (ms / 3600000).toFixed(2);
    return `${hrs} hrs`;
}

function calcFee(type, entryTime) {
    const hrs = Math.max((Date.now() - entryTime) / 3600000, 0.25); // min 15min
    return Math.ceil(hrs * PRICING[type]);
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ParkingLot() {
    const [lot, setLot] = useState(buildInitialLot);
    const [tickets, setTickets] = useState({});
    const [tab, setTab] = useState("park");

    // Park form
    const [vehicleNo, setVehicleNo] = useState("");
    const [vehicleType, setVehicleType] = useState("4W");
    const [lastTicket, setLastTicket] = useState(null);

    // Remove form
    const [ticketInput, setTicketInput] = useState("");
    const [lastReceipt, setLastReceipt] = useState(null);
    const [removeError, setRemoveError] = useState("");

    // Toast
    const [toast, setToast] = useState(null);

    function showToast(msg, color = "#16A34A") {
        setToast({ msg, color });
        setTimeout(() => setToast(null), 3000);
    }

    function findSpot(type) {
        for (let f = 0; f < FLOORS; f++) {
            const spot = lot[f].find((s) => s.type === type && !s.occupied);
            if (spot) return { floor: f, spotId: spot.spotId };
        }
        return null;
    }

    function parkVehicle() {
        const vno = vehicleNo.trim().toUpperCase();
        if (!vno) return showToast("Enter vehicle number", "#DC2626");
        // check duplicate
        const alreadyParked = Object.values(tickets).find(
            (t) => t.vehicleNo === vno && !t.exitTime
        );
        if (alreadyParked) return showToast(`${vno} is already parked!`, "#DC2626");
        const found = findSpot(vehicleType);
        if (!found) return showToast(`No ${TYPE_LABEL[vehicleType]} spots available`, "#DC2626");
        const ticketId = generateTicketId();
        const entryTime = Date.now();
        setLot((prev) => {
            const next = structuredClone(prev);
            next[found.floor][found.spotId].occupied = true;
            next[found.floor][found.spotId].ticketId = ticketId;
            return next;
        });
        const ticket = {
            ticketId,
            vehicleNo: vno,
            vehicleType,
            floor: found.floor,
            spotId: found.spotId,
            entryTime,
            exitTime: null,
        };
        setTickets((prev) => ({ ...prev, [ticketId]: ticket }));
        setLastTicket(ticket);
        setVehicleNo("");
        showToast(`Parked! Ticket: ${ticketId}`);
    }

    function removeVehicle() {
        setRemoveError("");
        const tid = ticketInput.trim().toUpperCase();
        const ticket = tickets[tid];
        if (!ticket) return setRemoveError("Ticket not found");
        if (ticket.exitTime) return setRemoveError("Vehicle already exited");
        const exitTime = Date.now();
        const fee = calcFee(ticket.vehicleType, ticket.entryTime);
        const duration = formatDuration(exitTime - ticket.entryTime);
        setLot((prev) => {
            const next = structuredClone(prev);
            next[ticket.floor][ticket.spotId].occupied = false;
            next[ticket.floor][ticket.spotId].ticketId = null;
            return next;
        });
        setTickets((prev) => ({
            ...prev,
            [tid]: { ...ticket, exitTime },
        }));
        setLastReceipt({ ...ticket, exitTime, fee, duration });
        setTicketInput("");
        showToast(`Vehicle exited. Fee: ₹${fee}`);
    }

    // ── Stats ────────────────────────────────────────────────────────────────
    function getAvailability() {
        const result = {};
        for (let f = 0; f < FLOORS; f++) {
            result[f] = {};
            for (const type of VEHICLE_TYPES) {
                const total = lot[f].filter((s) => s.type === type).length;
                const free = lot[f].filter((s) => s.type === type && !s.occupied).length;
                result[f][type] = { total, free };
            }
        }
        return result;
    }

    const avail = getAvailability();
    // total free across all floors
    const totalFree = VEHICLE_TYPES.reduce((acc, t) => {
        return acc + Object.values(avail).reduce((a, f) => a + f[t].free, 0);
    }, 0);
    const totalSpots = FLOORS * SPOTS_PER_FLOOR;

    // ── Styles ───────────────────────────────────────────────────────────────
    const s = {
        wrap: {
            minHeight: "100vh",
            background: "#0F172A",
            fontFamily: "'Inter', system-ui, sans-serif",
            color: "#E2E8F0",
            padding: "0 0 60px",
        },
        header: {
            background: "linear-gradient(135deg, #1E293B 0%, #0F172A 100%)",
            borderBottom: "1px solid #1E3A5F",
            padding: "20px 24px 0",
        },
        headerTop: {
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 4,
        },
        logo: {
            width: 40,
            height: 40,
            background: "linear-gradient(135deg, #3B82F6, #6366F1)",
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 20,
        },
        title: { fontSize: 22, fontWeight: 700, color: "#F1F5F9", margin: 0 },
        subtitle: { fontSize: 12, color: "#64748B", margin: "0 0 16px 52px" },
        tabs: { display: "flex", gap: 0, borderBottom: "none" },
        tab: (active) => ({
            padding: "10px 18px",
            fontSize: 13,
            fontWeight: 600,
            border: "none",
            borderBottom: active ? "2px solid #3B82F6" : "2px solid transparent",
            background: "none",
            color: active ? "#3B82F6" : "#64748B",
            cursor: "pointer",
            transition: "all 0.15s",
        }),
        body: { padding: "20px 16px", maxWidth: 480, margin: "0 auto" },
        card: {
            background: "#1E293B",
            border: "1px solid #334155",
            borderRadius: 12,
            padding: 16,
            marginBottom: 14,
        },
        label: {
            fontSize: 11,
            fontWeight: 600,
            color: "#64748B",
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 6,
            display: "block",
        },
        input: {
            width: "100%",
            padding: "10px 12px",
            background: "#0F172A",
            border: "1px solid #334155",
            borderRadius: 8,
            color: "#F1F5F9",
            fontSize: 14,
            outline: "none",
            boxSizing: "border-box",
        },
        typeGrid: {
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 8,
            marginTop: 2,
        },
        typeBtn: (active, type) => ({
            padding: "10px 4px",
            border: `2px solid ${active ? TYPE_COLOR[type].border : "#334155"}`,
            borderRadius: 8,
            background: active ? TYPE_COLOR[type].bg + "22" : "#0F172A",
            color: active ? TYPE_COLOR[type].text : "#94A3B8",
            cursor: "pointer",
            fontSize: 12,
            fontWeight: 600,
            textAlign: "center",
            lineHeight: 1.6,
            transition: "all 0.15s",
        }),
        btn: (color = "#3B82F6") => ({
            width: "100%",
            padding: "12px",
            background: color,
            border: "none",
            borderRadius: 8,
            color: "#fff",
            fontSize: 14,
            fontWeight: 700,
            cursor: "pointer",
            transition: "opacity 0.15s",
        }),
        ticketCard: {
            background: "linear-gradient(135deg, #1E3A5F, #1E293B)",
            border: "1px solid #3B82F6",
            borderRadius: 12,
            padding: 16,
            marginTop: 14,
        },
        receiptCard: {
            background: "linear-gradient(135deg, #14532D22, #1E293B)",
            border: "1px solid #16A34A",
            borderRadius: 12,
            padding: 16,
            marginTop: 14,
        },
        row: {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
        },
        val: { fontWeight: 700, color: "#F1F5F9", fontSize: 14 },
        key: { fontSize: 12, color: "#94A3B8" },
        bigFee: { fontSize: 28, fontWeight: 800, color: "#4ADE80" },
        error: { color: "#F87171", fontSize: 12, marginTop: 8 },
        floorCard: {
            background: "#0F172A",
            border: "1px solid #1E3A5F",
            borderRadius: 10,
            padding: 12,
            marginBottom: 10,
        },
        floorTitle: { fontSize: 13, fontWeight: 700, color: "#93C5FD", marginBottom: 8 },
        spotsRow: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 },
        spotChip: (free, total, type) => ({
            background: free === 0 ? "#1C1C2E" : TYPE_COLOR[type].bg + "18",
            border: `1px solid ${free === 0 ? "#3F3F5F" : TYPE_COLOR[type].border}`,
            borderRadius: 8,
            padding: "8px 6px",
            textAlign: "center",
        }),
        pricingGrid: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 },
        priceChip: (type) => ({
            background: TYPE_COLOR[type].bg + "18",
            border: `1px solid ${TYPE_COLOR[type].border}`,
            borderRadius: 8,
            padding: "10px 8px",
            textAlign: "center",
        }),
        toast: (color) => ({
            position: "fixed",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            background: color,
            color: "#fff",
            padding: "10px 20px",
            borderRadius: 24,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            zIndex: 999,
            whiteSpace: "nowrap",
        }),
        spotGrid: { display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 },
        spotDot: (occupied, type) => ({
            width: 24,
            height: 24,
            borderRadius: 4,
            background: occupied ? "#334155" : TYPE_COLOR[type].bg + "33",
            border: `1px solid ${occupied ? "#475569" : TYPE_COLOR[type].border}`,
            fontSize: 9,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: occupied ? "#64748B" : TYPE_COLOR[type].text,
        }),
    };

    return (
        <div style={s.wrap}>
            {/* Header */}
            <div style={s.header}>
                <div style={s.headerTop}>
                    <div style={s.logo}> </div>
                    <div>
                        <h1 style={s.title}>ParkSmart</h1>
                    </div>
                    <div style={{ marginLeft: "auto", textAlign: "right" }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#3B82F6" }}>
                            {totalFree}
                        </div>
                        <div style={{ fontSize: 10, color: "#64748B" }}>spots free</div>
                    </div>
                </div>
                <p style={s.subtitle}>{FLOORS} Floors · {totalSpots} Spots</p>
                <div style={s.tabs}>
                    {[["park", " Park"], ["remove", " Exit"], ["availability", " Status"]].map(
                        ([id, label]) => (
                            <button
                                key={id}
                                style={s.tab(tab === id)}
                                onClick={() => {
                                    setTab(id);
                                    setLastTicket(null);
                                    setLastReceipt(null);
                                }}
                            >
                                {label}
                            </button>
                        )
                    )}
                </div>
            </div>

            <div style={s.body}>
                {/* ── PARK ── */}
                {tab === "park" && (
                    <>
                        <div style={s.card}>
                            <label style={s.label}>Vehicle Number</label>
                            <input
                                style={s.input}
                                placeholder="e.g. MH12AB1234"
                                value={vehicleNo}
                                onChange={(e) => setVehicleNo(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && parkVehicle()}
                            />
                            <label style={{ ...s.label, marginTop: 14 }}>Vehicle Type</label>
                            <div style={s.typeGrid}>
                                {VEHICLE_TYPES.map((t) => (
                                    <button
                                        key={t}
                                        style={s.typeBtn(vehicleType === t, t)}
                                        onClick={() => setVehicleType(t)}
                                    >
                                        <div style={{ fontSize: 20 }}>{TYPE_ICON[t]}</div>
                                        <div>{TYPE_LABEL[t]}</div>
                                        <div style={{ fontSize: 10, opacity: 0.7 }}>₹{PRICING[t]}/hr</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button style={s.btn()} onClick={parkVehicle}>Park Vehicle →</button>
                        {lastTicket && (
                            <div style={s.ticketCard}>
                                <div style={{
                                    fontSize: 11, color: "#93C5FD", fontWeight: 700, marginBottom: 10,
                                    textTransform: "uppercase", letterSpacing: 1,
                                }}>
                                    🎫 Parking Ticket
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Ticket ID</span>
                                    <span style={{ ...s.val, color: "#60A5FA", fontFamily: "monospace", fontSize: 15 }}>
                                        {lastTicket.ticketId}
                                    </span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Vehicle</span>
                                    <span style={s.val}>
                                        {lastTicket.vehicleNo} · {TYPE_ICON[lastTicket.vehicleType]} {TYPE_LABEL[lastTicket.vehicleType]}
                                    </span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Floor</span>
                                    <span style={s.val}>Floor {lastTicket.floor + 1}</span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Spot</span>
                                    <span style={s.val}>#{String(lastTicket.spotId + 1).padStart(2, "0")}</span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Entry</span>
                                    <span style={s.val}>{new Date(lastTicket.entryTime).toLocaleTimeString()}</span>
                                </div>
                                <div style={{
                                    marginTop: 10, padding: "8px 10px", background: "#0F172A",
                                    borderRadius: 6, fontSize: 11, color: "#94A3B8", textAlign: "center",
                                }}>
                                    Keep this ticket. You'll need the Ticket ID to exit.
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ── REMOVE ── */}
                {tab === "remove" && (
                    <>
                        <div style={s.card}>
                            <label style={s.label}>Ticket ID</label>
                            <input
                                style={s.input}
                                placeholder="e.g. TKT-AB12CD"
                                value={ticketInput}
                                onChange={(e) => {
                                    setTicketInput(e.target.value.toUpperCase());
                                    setRemoveError("");
                                }}
                                onKeyDown={(e) => e.key === "Enter" && removeVehicle()}
                            />
                            {removeError && <div style={s.error}>⚠ {removeError}</div>}
                        </div>
                        <button style={s.btn("#DC2626")} onClick={removeVehicle}>Exit Vehicle →</button>
                        {lastReceipt && (
                            <div style={s.receiptCard}>
                                <div style={{
                                    fontSize: 11, color: "#4ADE80", fontWeight: 700, marginBottom: 10,
                                    textTransform: "uppercase", letterSpacing: 1,
                                }}>
                                    ✅ Exit Receipt
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Vehicle</span>
                                    <span style={s.val}>
                                        {lastReceipt.vehicleNo} {TYPE_ICON[lastReceipt.vehicleType]} {TYPE_LABEL[lastReceipt.vehicleType]}
                                    </span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Duration</span>
                                    <span style={s.val}>{lastReceipt.duration}</span>
                                </div>
                                <div style={s.row}>
                                    <span style={s.key}>Rate</span>
                                    <span style={s.val}>₹{PRICING[lastReceipt.vehicleType]}/hr</span>
                                </div>
                                <div style={{ borderTop: "1px solid #334155", margin: "10px 0" }} />
                                <div style={s.row}>
                                    <span style={{ fontSize: 14, color: "#94A3B8", fontWeight: 600 }}>Total Fee</span>
                                    <span style={s.bigFee}>₹{lastReceipt.fee}</span>
                                </div>
                                <div style={{ fontSize: 11, color: "#4ADE80", textAlign: "center", marginTop: 8 }}>
                                    Payment received. Thank you!
                                </div>
                            </div>
                        )}

                        {/* Active tickets quick reference */}
                        <div style={{ marginTop: 20 }}>
                            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600, marginBottom: 8, textTransform: "uppercase" }}>
                                Active Tickets
                            </div>
                            {Object.values(tickets).filter((t) => !t.exitTime).length === 0 && (
                                <div style={{ color: "#475569", fontSize: 13, textAlign: "center", padding: 16 }}>
                                    No vehicles currently parked.
                                </div>
                            )}
                            {Object.values(tickets)
                                .filter((t) => !t.exitTime)
                                .map((t) => (
                                    <div
                                        key={t.ticketId}
                                        style={{ ...s.card, padding: "10px 12px", marginBottom: 8, cursor: "pointer" }}
                                        onClick={() => setTicketInput(t.ticketId)}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                            <div>
                                                <span style={{ fontSize: 13, fontWeight: 700, color: "#93C5FD", fontFamily: "monospace" }}>
                                                    {t.ticketId}
                                                </span>
                                                <span style={{ fontSize: 12, color: "#64748B", marginLeft: 8 }}>
                                                    {t.vehicleNo}
                                                </span>
                                            </div>
                                            <span style={{ fontSize: 12, color: "#94A3B8" }}>
                                                F{t.floor + 1} · #{String(t.spotId + 1).padStart(2, "0")}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </>
                )}

                {/* ── AVAILABILITY ── */}
                {tab === "availability" && (
                    <>
                        {/* Pricing */}
                        <div style={{ ...s.card, marginBottom: 14 }}>
                            <div style={{ fontSize: 11, color: "#64748B", fontWeight: 700, marginBottom: 10, textTransform: "uppercase" }}>
                                Pricing
                            </div>
                            <div style={s.pricingGrid}>
                                {VEHICLE_TYPES.map((t) => (
                                    <div key={t} style={s.priceChip(t)}>
                                        <div style={{ fontSize: 18 }}>{TYPE_ICON[t]}</div>
                                        <div style={{ fontSize: 11, color: TYPE_COLOR[t].text, fontWeight: 600 }}>
                                            {TYPE_LABEL[t]}
                                        </div>
                                        <div style={{ fontSize: 14, fontWeight: 800, color: "#F1F5F9" }}>
                                            ₹{PRICING[t]}/hr
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Summary row */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 14 }}>
                            {VEHICLE_TYPES.map((t) => {
                                const free = Object.values(avail).reduce((a, f) => a + f[t].free, 0);
                                const total = Object.values(avail).reduce((a, f) => a + f[t].total, 0);
                                return (
                                    <div key={t} style={{ ...s.card, padding: "10px 8px", textAlign: "center", marginBottom: 0 }}>
                                        <div style={{ fontSize: 18 }}>{TYPE_ICON[t]}</div>
                                        <div style={{ fontSize: 20, fontWeight: 800, color: free === 0 ? "#EF4444" : "#F1F5F9" }}>
                                            {free}
                                        </div>
                                        <div style={{ fontSize: 10, color: "#64748B" }}>/ {total} free</div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Per floor breakdown */}
                        {[0, 1, 2].map((f) => (
                            <div key={f} style={s.floorCard}>
                                <div style={s.floorTitle}>Floor {f + 1}</div>
                                <div style={s.spotsRow}>
                                    {VEHICLE_TYPES.map((t) => {
                                        const { free, total } = avail[f][t];
                                        return (
                                            <div key={t} style={s.spotChip(free, total, t)}>
                                                <div style={{ fontSize: 14 }}>{TYPE_ICON[t]}</div>
                                                <div style={{ fontSize: 16, fontWeight: 800, color: free === 0 ? "#EF4444" : "#F1F5F9" }}>
                                                    {free}
                                                </div>
                                                <div style={{ fontSize: 10, color: "#64748B" }}>/ {total}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                                {/* Visual spot grid */}
                                <div style={s.spotGrid}>
                                    {lot[f].map((spot) => (
                                        <div
                                            key={spot.spotId}
                                            style={s.spotDot(spot.occupied, spot.type)}
                                            title={`Spot ${spot.spotId + 1} (${spot.type})`}
                                        >
                                            {spot.occupied ? "×" : TYPE_ICON[spot.type]}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </>
                )}
            </div>

            {toast && <div style={s.toast(toast.color)}>{toast.msg}</div>}
        </div>
    );
}