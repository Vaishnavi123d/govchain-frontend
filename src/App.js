import { useState, useEffect } from "react";
import { ethers } from "ethers";
import FundTrackerABI from "./FundTracker.json";

const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

function App() {
  const [account, setAccount] = useState(null);
  const [contract, setContract] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("public");

  // Form states
  const [projectName, setProjectName] = useState("");
  const [contractorAddr, setContractorAddr] = useState("");
  const [auditorAddr, setAuditorAddr] = useState("");

  // ── CONNECT METAMASK ──────────────────────────────
  async function connectWallet() {
    if (!window.ethereum) {
      alert("Please install MetaMask!");
      return;
    }
    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });
    setAccount(accounts[0]);

    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const c = new ethers.Contract(CONTRACT_ADDRESS, FundTrackerABI.abi, signer);
    setContract(c);
    loadProjects(c);
  }

  // ── LOAD ALL PROJECTS ─────────────────────────────
  async function loadProjects(c) {
    try {
      const count = await c.projectCount();
      const loaded = [];
      for (let i = 0; i < count; i++) {
        const p = await c.projects(i);
        const msCount = await c.getMilestoneCount(i);
        const milestones = [];
        for (let j = 0; j < msCount; j++) {
          const m = await c.getMilestone(i, j);
          milestones.push({
            title: m[0],
            amount: ethers.formatEther(m[1]),
            submitted: m[2],
            verified: m[3],
            paid: m[4],
          });
        }
        loaded.push({
          id: i,
          name: p.name,
          contractor: p.contractor,
          auditor: p.auditor,
          totalBudget: ethers.formatEther(p.totalBudget),
          releasedAmount: ethers.formatEther(p.releasedAmount),
          active: p.active,
          milestones,
        });
      }
      setProjects(loaded);
    } catch (e) {
      console.error(e);
    }
  }

  // ── CREATE PROJECT ────────────────────────────────
  async function createProject() {
    if (!contract) return alert("Connect wallet first!");
    if (!projectName || !contractorAddr || !auditorAddr)
      return alert("Fill all fields!");

    try {
      setLoading(true);
      const tx = await contract.createProject(
        projectName,
        contractorAddr,
        auditorAddr,
        ["Land Survey", "Foundation Work", "Final Completion"],
        [
          ethers.parseEther("1.0"),
          ethers.parseEther("2.0"),
          ethers.parseEther("2.0"),
        ],
        { value: ethers.parseEther("5.0") }
      );
      await tx.wait();
      alert("✅ Project created! Funds locked in smart contract.");
      loadProjects(contract);
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── SUBMIT MILESTONE ──────────────────────────────
  async function submitMilestone(projectId, milestoneId) {
    try {
      setLoading(true);
      const tx = await contract.submitMilestone(projectId, milestoneId);
      await tx.wait();
      alert("✅ Milestone submitted! Waiting for auditor verification.");
      loadProjects(contract);
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── VERIFY & RELEASE ──────────────────────────────
  async function verifyAndRelease(projectId, milestoneId) {
    try {
      setLoading(true);
      const tx = await contract.verifyAndRelease(projectId, milestoneId);
      await tx.wait();
      alert("✅ Milestone verified! Payment automatically released to contractor.");
      loadProjects(contract);
    } catch (e) {
      alert("Error: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── UI ────────────────────────────────────────────
  return (
    <div style={styles.app}>
      {/* HEADER */}
      <div style={styles.header}>
        <div>
          <div style={styles.logo}>⬡ GovChain</div>
          <div style={styles.logoSub}>Blockchain Fund Tracker</div>
        </div>
        <button
          style={styles.connectBtn}
          onClick={connectWallet}
        >
          {account
            ? `✅ ${account.slice(0, 6)}...${account.slice(-4)}`
            : "🔗 Connect MetaMask"}
        </button>
      </div>

      {/* TABS */}
      <div style={styles.tabs}>
        {["public", "government", "auditor", "contractor"].map((tab) => (
          <button
            key={tab}
            style={{
              ...styles.tab,
              ...(activeTab === tab ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab(tab)}
          >
            {tab === "public" && "🌐 Public"}
            {tab === "government" && "🏛 Government"}
            {tab === "auditor" && "🔍 Auditor"}
            {tab === "contractor" && "🔧 Contractor"}
          </button>
        ))}
      </div>

      {/* PUBLIC TAB */}
      {activeTab === "public" && (
        <div style={styles.panel}>
          <h2 style={styles.sectionTitle}>All Projects</h2>
          {projects.length === 0 && (
            <p style={styles.empty}>No projects yet. Connect wallet to load.</p>
          )}
          {projects.map((p) => (
            <div key={p.id} style={styles.card}>
              <div style={styles.cardTitle}>{p.name}</div>
              <div style={styles.cardRow}>
                <span style={styles.label}>Total Budget:</span>
                <span style={styles.value}>{p.totalBudget} ETH</span>
              </div>
              <div style={styles.cardRow}>
                <span style={styles.label}>Released:</span>
                <span style={{ ...styles.value, color: "#0af0b8" }}>
                  {p.releasedAmount} ETH
                </span>
              </div>
              <div style={styles.cardRow}>
                <span style={styles.label}>Contractor:</span>
                <span style={styles.address}>{p.contractor}</span>
              </div>
              <div style={styles.cardRow}>
                <span style={styles.label}>Auditor:</span>
                <span style={styles.address}>{p.auditor}</span>
              </div>
              <div style={{ marginTop: 12 }}>
                <div style={styles.label}>Milestones:</div>
                {p.milestones.map((m, i) => (
                  <div key={i} style={styles.milestone}>
                    <span>{m.title}</span>
                    <span style={styles.msAmount}>{m.amount} ETH</span>
                    <span
                      style={{
                        ...styles.badge,
                        background: m.paid
                          ? "#0af0b8"
                          : m.submitted
                          ? "#f0b90b"
                          : "#333",
                        color: m.paid || m.submitted ? "#000" : "#888",
                      }}
                    >
                      {m.paid ? "PAID" : m.submitted ? "SUBMITTED" : "PENDING"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* GOVERNMENT TAB */}
      {activeTab === "government" && (
        <div style={styles.panel}>
          <h2 style={styles.sectionTitle}>Create New Project</h2>
          <div style={styles.card}>
            <div style={styles.formRow}>
              <label style={styles.label}>Project Name</label>
              <input
                style={styles.input}
                placeholder="e.g. NH-48 Highway Expansion"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div style={styles.formRow}>
              <label style={styles.label}>Contractor Wallet Address</label>
              <input
                style={styles.input}
                placeholder="0x..."
                value={contractorAddr}
                onChange={(e) => setContractorAddr(e.target.value)}
              />
            </div>
            <div style={styles.formRow}>
              <label style={styles.label}>Auditor Wallet Address</label>
              <input
                style={styles.input}
                placeholder="0x..."
                value={auditorAddr}
                onChange={(e) => setAuditorAddr(e.target.value)}
              />
            </div>
            <div style={styles.formRow}>
              <label style={styles.label}>Budget (fixed: 5 ETH with 3 milestones)</label>
              <input style={styles.input} value="1 ETH + 2 ETH + 2 ETH = 5 ETH total" disabled />
            </div>
            <button
              style={styles.btn}
              onClick={createProject}
              disabled={loading}
            >
              {loading ? "⏳ Processing..." : "⬡ Deploy & Lock Funds"}
            </button>
          </div>
        </div>
      )}

      {/* AUDITOR TAB */}
      {activeTab === "auditor" && (
        <div style={styles.panel}>
          <h2 style={styles.sectionTitle}>Verify Milestones</h2>
          {projects.map((p) =>
            p.milestones.map((m, mi) =>
              m.submitted && !m.verified ? (
                <div key={`${p.id}-${mi}`} style={styles.card}>
                  <div style={styles.cardTitle}>{p.name}</div>
                  <div style={styles.cardRow}>
                    <span style={styles.label}>Milestone:</span>
                    <span style={styles.value}>{m.title}</span>
                  </div>
                  <div style={styles.cardRow}>
                    <span style={styles.label}>Amount to Release:</span>
                    <span style={{ ...styles.value, color: "#f0b90b" }}>
                      {m.amount} ETH
                    </span>
                  </div>
                  <button
                    style={styles.btn}
                    onClick={() => verifyAndRelease(p.id, mi)}
                    disabled={loading}
                  >
                    {loading ? "⏳ Processing..." : "✅ Verify & Release Payment"}
                  </button>
                </div>
              ) : null
            )
          )}
          {projects.every((p) => p.milestones.every((m) => !m.submitted || m.verified)) && (
            <p style={styles.empty}>No milestones pending verification.</p>
          )}
        </div>
      )}

      {/* CONTRACTOR TAB */}
      {activeTab === "contractor" && (
        <div style={styles.panel}>
          <h2 style={styles.sectionTitle}>My Milestones</h2>
          {projects.map((p) =>
            p.milestones.map((m, mi) =>
              !m.paid ? (
                <div key={`${p.id}-${mi}`} style={styles.card}>
                  <div style={styles.cardTitle}>{p.name}</div>
                  <div style={styles.cardRow}>
                    <span style={styles.label}>Milestone:</span>
                    <span style={styles.value}>{m.title}</span>
                  </div>
                  <div style={styles.cardRow}>
                    <span style={styles.label}>Amount:</span>
                    <span style={{ ...styles.value, color: "#0af0b8" }}>
                      {m.amount} ETH
                    </span>
                  </div>
                  {!m.submitted && (
                    <button
                      style={styles.btn}
                      onClick={() => submitMilestone(p.id, mi)}
                      disabled={loading}
                    >
                      {loading ? "⏳ Processing..." : "📤 Submit Completion"}
                    </button>
                  )}
                  {m.submitted && !m.paid && (
                    <div style={{ ...styles.badge, background: "#f0b90b", color: "#000", display:"inline-block", marginTop:8 }}>
                      ⏳ Awaiting Auditor Verification
                    </div>
                  )}
                </div>
              ) : null
            )
          )}
        </div>
      )}

      {loading && <div style={styles.loadingBar}>⏳ Transaction in progress on blockchain...</div>}
    </div>
  );
}

// ── STYLES ────────────────────────────────────────────
const styles = {
  app: { background: "#060b14", minHeight: "100vh", color: "#c8ddf0", fontFamily: "monospace" },
  header: { background: "#0d1724", borderBottom: "1px solid #1e3050", padding: "16px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" },
  logo: { fontSize: 22, fontWeight: "bold", color: "#0af0b8" },
  logoSub: { fontSize: 11, color: "#6a8caa", marginTop: 2 },
  connectBtn: { background: "transparent", border: "1px solid #0af0b8", color: "#0af0b8", padding: "8px 16px", cursor: "pointer", fontFamily: "monospace", fontSize: 13 },
  tabs: { display: "flex", borderBottom: "1px solid #1e3050", background: "#0d1724" },
  tab: { background: "transparent", border: "none", borderBottom: "2px solid transparent", color: "#6a8caa", padding: "12px 24px", cursor: "pointer", fontFamily: "monospace", fontSize: 13 },
  tabActive: { color: "#0af0b8", borderBottom: "2px solid #0af0b8" },
  panel: { maxWidth: 800, margin: "32px auto", padding: "0 24px" },
  sectionTitle: { color: "#0af0b8", fontFamily: "monospace", marginBottom: 20, fontSize: 16 },
  card: { background: "#0d1724", border: "1px solid #1e3050", padding: 20, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 12, color: "#fff" },
  cardRow: { display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 13 },
  label: { color: "#6a8caa" },
  value: { color: "#c8ddf0", fontFamily: "monospace" },
  address: { color: "#c8ddf0", fontFamily: "monospace", fontSize: 11 },
  milestone: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: "1px solid #1e3050", fontSize: 13 },
  msAmount: { color: "#0af0b8", fontFamily: "monospace" },
  badge: { padding: "2px 8px", fontSize: 10, fontFamily: "monospace" },
  formRow: { marginBottom: 16 },
  input: { width: "100%", background: "#060b14", border: "1px solid #1e3050", color: "#c8ddf0", padding: "10px 14px", fontFamily: "monospace", fontSize: 13, marginTop: 6, boxSizing: "border-box" },
  btn: { background: "transparent", border: "1px solid #0af0b8", color: "#0af0b8", padding: "10px 20px", cursor: "pointer", fontFamily: "monospace", fontSize: 13, marginTop: 12, width: "100%" },
  empty: { color: "#6a8caa", textAlign: "center", marginTop: 40 },
  loadingBar: { position: "fixed", bottom: 24, right: 24, background: "#0d1724", border: "1px solid #f0b90b", color: "#f0b90b", padding: "12px 20px", fontFamily: "monospace", fontSize: 13 },
};

export default App;