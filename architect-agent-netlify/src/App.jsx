import { useState, useRef, useEffect } from "react";

const PLATFORMS = [
  { id: "sfmc", name: "Salesforce Marketing Cloud", short: "SFMC", icon: "☁️", color: "#00A1E0" },
  { id: "braze", name: "Braze", short: "Braze", icon: "🔥", color: "#F7941D" },
  { id: "adobe", name: "Adobe Campaign", short: "Adobe", icon: "🔺", color: "#FF0000" },
  { id: "hubspot", name: "HubSpot", short: "HubSpot", icon: "🟠", color: "#FF7A59" },
  { id: "klaviyo", name: "Klaviyo", short: "Klaviyo", icon: "📧", color: "#2ECC71" },
  { id: "iterable", name: "Iterable", short: "Iterable", icon: "🔄", color: "#6C5CE7" },
  { id: "sendgrid", name: "SendGrid", short: "SendGrid", icon: "📤", color: "#1A82E2" },
  { id: "mailchimp", name: "Mailchimp", short: "Mailchimp", icon: "🐵", color: "#FFE01B" },
  { id: "customer_io", name: "Customer.io", short: "Customer.io", icon: "👤", color: "#5BB4C4" },
  { id: "marketo", name: "Marketo", short: "Marketo", icon: "🎯", color: "#5C4C9F" },
];

const ARCHITECT_TASKS = [
  {
    id: "data_schema",
    label: "Data Extension Schema",
    icon: "🗃️",
    desc: "Define all data extensions, field types, relationships, and keys",
    promptSuffix: `Generate the complete Data Extension (or equivalent data structure) schema needed for this campaign. Include:
- All DE/table names with clear naming conventions
- Every field with name, data type, length, nullable, default value
- Primary keys and relationships between DEs
- Any lookup/reference DEs needed
Format as a clean, structured specification the Architect can review and hand to a Developer.`,
  },
  {
    id: "audience_sql",
    label: "Audience Segmentation",
    icon: "👥",
    desc: "SQL queries and segment logic for targeting",
    promptSuffix: `Generate the audience segmentation strategy and actual queries. Include:
- Segment definitions with clear business logic
- Platform-specific query code (SQL for SFMC, segment builder config for others)
- Inclusion and exclusion criteria
- Estimated logic for engagement scoring if relevant
- Suppression list considerations
Format as ready-to-use queries with comments explaining the logic.`,
  },
  {
    id: "personalization",
    label: "Personalization Strategy",
    icon: "✨",
    desc: "Dynamic content rules, merge fields, personalization tokens",
    promptSuffix: `Generate the complete personalization strategy. Include:
- All personalization tokens/merge fields needed with fallback values
- Dynamic content rules (what content shows to which segment)
- Platform-specific syntax (AMPscript for SFMC, Liquid for Braze, etc.)
- Content block strategy for reusable components
- Any conditional logic for content variations
Format as a specification with actual code snippets the Developer will implement.`,
  },
  {
    id: "journey_spec",
    label: "Journey Architecture",
    icon: "🗺️",
    desc: "Multi-step journey logic, triggers, waits, decision splits",
    promptSuffix: `Generate the complete journey/automation architecture. Include:
- Entry trigger definition and criteria
- Each step in sequence with timing/delays
- Decision splits with exact criteria
- Exit criteria and re-entry rules
- A/B test configuration if applicable
- Goal tracking and conversion events
Format as a clear journey specification document that maps to the platform's journey/flow builder.`,
  },
];

const PLATFORM_KNOWLEDGE = {
  sfmc: `You are an expert in Salesforce Marketing Cloud. Use SFMC-specific terminology:
- Data Extensions (not tables), Subscriber Key (not user ID)
- AMPscript for personalization (%%[ ]%% syntax)
- SQL in Automation Studio / Query Activities
- Journey Builder for automations
- Content Builder for email assets
- Publication Lists for suppression
- Use proper SFMC SQL dialect (no LIMIT, use TOP instead)`,
  braze: `You are an expert in Braze. Use Braze-specific terminology:
- Custom Attributes and Events (not fields)
- Liquid templating ({{ }}) for personalization
- Canvas for journey orchestration, Campaigns for single sends
- Connected Content for real-time data pulls
- Segments with filters, not SQL
- Currents for data streaming
- Use Braze REST API object schemas`,
  adobe: `You are an expert in Adobe Campaign (Classic/Standard). Use Adobe-specific terminology:
- Schemas and targeting dimensions
- Workflows for automation
- Personalization blocks with <%= %> syntax
- Delivery templates for emails
- Typology rules for filtering
- Use Adobe Campaign query editor syntax`,
  hubspot: `You are an expert in HubSpot Marketing Hub. Use HubSpot-specific terminology:
- Contact Properties and Custom Properties
- Active Lists and Static Lists for segmentation
- HubL templating for personalization
- Workflows for automation
- Smart Content for dynamic content
- Deal and Contact pipelines`,
  klaviyo: `You are an expert in Klaviyo. Use Klaviyo-specific terminology:
- Profiles and Custom Properties
- Segments and Lists
- Django/Jinja templating syntax ({{ }} and {% %})
- Flows for automated journeys
- Catalog data for product recommendations
- Metrics/Events for behavioral triggers`,
  iterable: `You are an expert in Iterable. Use Iterable-specific terminology:
- User Profiles and Custom Fields
- Segments and Cohorts
- Handlebars templating ({{ }})
- Workflows for journey orchestration
- Catalogs for dynamic data
- Custom Events for triggers`,
  sendgrid: `You are an expert in Twilio SendGrid. Use SendGrid-specific terminology:
- Contacts and Custom Fields
- Lists and Segments
- Dynamic Templates with Handlebars
- Automations (Marketing Campaigns)
- Substitution tags for personalization
- Event Webhooks for tracking`,
  mailchimp: `You are an expert in Mailchimp. Use Mailchimp-specific terminology:
- Audiences and Tags
- Segments and Groups
- Merge Tags (*|FNAME|* syntax) for personalization
- Customer Journeys for automation
- Content Blocks and Templates
- Predicted Demographics`,
  customer_io: `You are an expert in Customer.io. Use Customer.io-specific terminology:
- People (Profiles) and Attributes
- Segments with filter conditions
- Liquid templating for personalization
- Campaigns (triggered) and Broadcasts (manual)
- Visual Workflow builder
- Events and Event-triggered logic`,
  marketo: `You are an expert in Adobe Marketo Engage. Use Marketo-specific terminology:
- Leads/People and Custom Fields
- Smart Lists for segmentation
- Tokens ({{lead.field}}) for personalization
- Smart Campaigns for automation (triggers + filters + flow)
- Programs and Channels
- Engagement Programs for nurture`,
};

function ArchitectAgent() {
  const [platform, setPlatform] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [brief, setBrief] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [approvalStates, setApprovalStates] = useState({});
  const [artifacts, setArtifacts] = useState({});
  const [followUp, setFollowUp] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const buildSystemPrompt = (taskId) => {
    const task = ARCHITECT_TASKS.find((t) => t.id === taskId);
    const platformName = PLATFORMS.find((p) => p.id === platform)?.name;
    return `You are the Architect's AI intern — a junior but highly knowledgeable assistant specializing in ${platformName}.

YOUR ROLE:
- You work FOR the Architect. They are the expert. You do the manual/tedious work.
- Generate production-ready specifications and code that the Architect can review.
- Be thorough but concise. The Architect doesn't want fluff — they want usable output.
- If the brief is vague, ask 1-2 clarifying questions BEFORE generating output.
- Always use platform-specific terminology and syntax.

${PLATFORM_KNOWLEDGE[platform]}

TASK: ${task.label}
${task.promptSuffix}

FORMAT RULES:
- Use markdown for structure
- Use code blocks with language tags for any code/queries
- Add brief comments explaining WHY, not just WHAT
- End with a "REVIEW NOTES" section flagging anything the Architect should double-check`;
  };

  const sendMessage = async (userMessage, taskId) => {
    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const apiMessages = newMessages.map((m) => ({
        role: m.role === "architect" ? "user" : m.role,
        content: m.content,
      }));

      const response = await fetch("/api/claude", {
        // In production this routes to /.netlify/functions/claude via netlify.toml redirect
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 4000,
          system: buildSystemPrompt(taskId || selectedTask),
          messages: apiMessages,
        }),
      });

      const data = await response.json();
      const assistantMessage = data.content
        ?.filter((item) => item.type === "text")
        .map((item) => item.text)
        .join("\n") || "I encountered an issue generating that. Could you rephrase?";

      setMessages((prev) => [...prev, { role: "assistant", content: assistantMessage }]);
      setArtifacts((prev) => ({
        ...prev,
        [taskId || selectedTask]: assistantMessage,
      }));
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `⚠️ Error connecting to AI: ${err.message}. Please try again.` },
      ]);
    }

    setIsLoading(false);
  };

  const startTask = (taskId) => {
    if (!brief.trim()) return;
    setSelectedTask(taskId);
    setMessages([]);
    setApprovalStates((prev) => ({ ...prev, [taskId]: "pending" }));
    const platformName = PLATFORMS.find((p) => p.id === platform)?.name;
    const task = ARCHITECT_TASKS.find((t) => t.id === taskId);
    sendMessage(
      `Campaign Brief: ${brief}\n\nPlatform: ${platformName}\n\nGenerate the ${task.label} for this campaign.`,
      taskId
    );
  };

  const handleApproval = (taskId, status) => {
    setApprovalStates((prev) => ({ ...prev, [taskId]: status }));
  };

  const handleFollowUp = () => {
    if (!followUp.trim()) return;
    sendMessage(followUp, selectedTask);
    setFollowUp("");
  };

  const renderMarkdown = (text) => {
    const lines = text.split("\n");
    const elements = [];
    let inCode = false;
    let codeLang = "";
    let codeLines = [];

    lines.forEach((line, i) => {
      if (line.startsWith("```")) {
        if (inCode) {
          elements.push(
            <div key={`code-${i}`} style={{
              background: "#080C14", borderRadius: 8, padding: 14, margin: "8px 0",
              border: "1px solid #1E293B", overflow: "auto",
            }}>
              {codeLang && (
                <div style={{ fontSize: 9, color: "#475569", marginBottom: 6, letterSpacing: 2, textTransform: "uppercase" }}>
                  {codeLang}
                </div>
              )}
              <pre style={{ margin: 0, fontSize: 11, lineHeight: 1.6, color: "#A5F3FC", whiteSpace: "pre-wrap" }}>
                {codeLines.join("\n")}
              </pre>
            </div>
          );
          codeLines = [];
          codeLang = "";
          inCode = false;
        } else {
          inCode = true;
          codeLang = line.replace("```", "").trim();
        }
        return;
      }

      if (inCode) {
        codeLines.push(line);
        return;
      }

      if (line.startsWith("# ")) {
        elements.push(<h3 key={i} style={{ fontSize: 15, color: "#E2E8F0", margin: "16px 0 6px", fontWeight: 700 }}>{line.slice(2)}</h3>);
      } else if (line.startsWith("## ")) {
        elements.push(<h4 key={i} style={{ fontSize: 13, color: "#94A3B8", margin: "12px 0 4px", fontWeight: 700 }}>{line.slice(3)}</h4>);
      } else if (line.startsWith("### ")) {
        elements.push(<h5 key={i} style={{ fontSize: 12, color: "#7C3AED", margin: "10px 0 4px", fontWeight: 600 }}>{line.slice(4)}</h5>);
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        elements.push(
          <div key={i} style={{ fontSize: 12, color: "#CBD5E1", padding: "2px 0 2px 16px", lineHeight: 1.6, position: "relative" }}>
            <span style={{ position: "absolute", left: 4, color: "#475569" }}>•</span>
            {renderInlineFormatting(line.slice(2))}
          </div>
        );
      } else if (line.startsWith("> ")) {
        elements.push(
          <div key={i} style={{
            borderLeft: "3px solid #7C3AED40", padding: "4px 12px", margin: "4px 0",
            color: "#94A3B8", fontSize: 11, fontStyle: "italic",
          }}>
            {line.slice(2)}
          </div>
        );
      } else if (line.trim() === "") {
        elements.push(<div key={i} style={{ height: 6 }} />);
      } else {
        elements.push(
          <p key={i} style={{ fontSize: 12, color: "#CBD5E1", lineHeight: 1.7, margin: "3px 0" }}>
            {renderInlineFormatting(line)}
          </p>
        );
      }
    });

    if (inCode && codeLines.length > 0) {
      elements.push(
        <div key="code-end" style={{
          background: "#080C14", borderRadius: 8, padding: 14, margin: "8px 0",
          border: "1px solid #1E293B", overflow: "auto",
        }}>
          <pre style={{ margin: 0, fontSize: 11, lineHeight: 1.6, color: "#A5F3FC", whiteSpace: "pre-wrap" }}>
            {codeLines.join("\n")}
          </pre>
        </div>
      );
    }

    return elements;
  };

  const renderInlineFormatting = (text) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i} style={{ color: "#E2E8F0", fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code key={i} style={{
            background: "#1E293B", padding: "1px 5px", borderRadius: 3,
            fontSize: 11, color: "#A5F3FC",
          }}>
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  // Platform Selection
  if (!platform) {
    return (
      <div style={{
        minHeight: "100vh", background: "#0B0F1A", color: "#E2E8F0",
        fontFamily: "'JetBrains Mono', 'SF Mono', monospace", padding: 24,
      }}>
        <div style={{
          position: "fixed", inset: 0, opacity: 0.02, pointerEvents: "none",
          backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }} />
        <div style={{ maxWidth: 680, margin: "60px auto", textAlign: "center" }}>
          <div style={{ fontSize: 10, letterSpacing: 6, color: "#0D9488", marginBottom: 8 }}>AGENT 1</div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: "0 0 8px" }}>
            🏗️ The Architect's Intern
          </h1>
          <p style={{ color: "#64748B", fontSize: 12, marginBottom: 32, lineHeight: 1.6 }}>
            Your AI assistant for campaign data architecture. Pick your platform to begin.
          </p>
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 10,
          }}>
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPlatform(p.id)}
                style={{
                  padding: "16px 14px", borderRadius: 10,
                  border: "1px solid #1E293B", background: "#0D1117",
                  cursor: "pointer", fontFamily: "inherit",
                  transition: "all 0.2s", textAlign: "left",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = p.color + "60";
                  e.currentTarget.style.background = p.color + "08";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#1E293B";
                  e.currentTarget.style.background = "#0D1117";
                }}
              >
                <span style={{ fontSize: 22 }}>{p.icon}</span>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#E2E8F0", marginTop: 8 }}>{p.short}</div>
                <div style={{ fontSize: 9, color: "#64748B", marginTop: 2 }}>{p.name}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const plat = PLATFORMS.find((p) => p.id === platform);

  return (
    <div style={{
      minHeight: "100vh", background: "#0B0F1A", color: "#E2E8F0",
      fontFamily: "'JetBrains Mono', 'SF Mono', monospace",
      display: "grid", gridTemplateColumns: "280px 1fr", height: "100vh",
    }}>
      {/* Left Sidebar */}
      <div style={{
        background: "#0D1117", borderRight: "1px solid #1E293B",
        padding: 20, display: "flex", flexDirection: "column", overflow: "auto",
      }}>
        {/* Agent Header */}
        <div style={{ marginBottom: 20 }}>
          <button
            onClick={() => { setPlatform(null); setSelectedTask(null); setMessages([]); setBrief(""); setArtifacts({}); setApprovalStates({}); }}
            style={{
              background: "none", border: "none", color: "#475569", cursor: "pointer",
              fontSize: 10, fontFamily: "inherit", padding: 0, marginBottom: 10,
            }}
          >
            ← Change Platform
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 24 }}>🏗️</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0D9488" }}>The Architect</div>
              <div style={{ fontSize: 9, color: "#64748B", letterSpacing: 2 }}>AI INTERN</div>
            </div>
          </div>
          <div style={{
            marginTop: 10, display: "flex", alignItems: "center", gap: 6,
            padding: "6px 10px", background: `${plat.color}10`, borderRadius: 6,
            border: `1px solid ${plat.color}30`, fontSize: 11, color: plat.color,
          }}>
            {plat.icon} {plat.short}
          </div>
        </div>

        {/* Campaign Brief */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 10, letterSpacing: 3, color: "#475569", marginBottom: 8 }}>
            CAMPAIGN BRIEF
          </div>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Describe the campaign to your intern...&#10;&#10;e.g. 'Build a 3-email welcome series for new e-commerce subscribers. Segment by first purchase category. A/B test subject lines. Include browse abandonment trigger after 24hrs.'"
            style={{
              width: "100%", minHeight: 120, padding: 10, borderRadius: 8,
              background: "#080C14", border: "1px solid #1E293B", color: "#E2E8F0",
              fontFamily: "inherit", fontSize: 11, resize: "vertical",
              lineHeight: 1.6, boxSizing: "border-box",
            }}
          />
        </div>

        {/* Task List */}
        <div style={{ fontSize: 10, letterSpacing: 3, color: "#475569", marginBottom: 8 }}>
          TASKS
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
          {ARCHITECT_TASKS.map((task) => {
            const approval = approvalStates[task.id];
            const isActive = selectedTask === task.id;
            const hasOutput = artifacts[task.id];

            return (
              <button
                key={task.id}
                onClick={() => {
                  if (hasOutput) {
                    setSelectedTask(task.id);
                    const taskMessages = [];
                    taskMessages.push({ role: "user", content: `Campaign Brief: ${brief}\n\nGenerate the ${task.label} for this campaign.` });
                    taskMessages.push({ role: "assistant", content: artifacts[task.id] });
                    setMessages(taskMessages);
                  } else {
                    startTask(task.id);
                  }
                }}
                disabled={!brief.trim()}
                style={{
                  padding: "10px 12px", borderRadius: 8, textAlign: "left",
                  border: isActive ? `1px solid #0D948860` : "1px solid #1E293B",
                  background: isActive ? "#0D948810" : "transparent",
                  cursor: brief.trim() ? "pointer" : "not-allowed",
                  fontFamily: "inherit", transition: "all 0.2s",
                  opacity: brief.trim() ? 1 : 0.4,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 16 }}>{task.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: isActive ? "#0D9488" : "#CBD5E1" }}>
                      {task.label}
                    </div>
                    <div style={{ fontSize: 9, color: "#64748B", marginTop: 2 }}>{task.desc}</div>
                  </div>
                  {approval && (
                    <div style={{
                      width: 18, height: 18, borderRadius: "50%", fontSize: 10,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: approval === "approved" ? "#10B981" : approval === "revision" ? "#F59E0B" : "#1E293B",
                      color: "#fff",
                    }}>
                      {approval === "approved" ? "✓" : approval === "revision" ? "↻" : "…"}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Progress */}
        <div style={{
          marginTop: 16, padding: 12, background: "#080C14", borderRadius: 8,
          border: "1px solid #1E293B",
        }}>
          <div style={{ fontSize: 9, color: "#475569", letterSpacing: 2, marginBottom: 6 }}>PROGRESS</div>
          <div style={{ display: "flex", gap: 4 }}>
            {ARCHITECT_TASKS.map((t) => (
              <div key={t.id} style={{
                flex: 1, height: 4, borderRadius: 2,
                background: approvalStates[t.id] === "approved" ? "#10B981"
                  : approvalStates[t.id] === "revision" ? "#F59E0B"
                  : artifacts[t.id] ? "#7C3AED"
                  : "#1E293B",
                transition: "background 0.3s",
              }} />
            ))}
          </div>
          <div style={{ fontSize: 9, color: "#64748B", marginTop: 6 }}>
            {Object.values(approvalStates).filter((s) => s === "approved").length} / {ARCHITECT_TASKS.length} approved
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
        {/* Chat Header */}
        {selectedTask && (
          <div style={{
            padding: "12px 20px", borderBottom: "1px solid #1E293B",
            display: "flex", alignItems: "center", gap: 10, background: "#0D1117",
          }}>
            <span style={{ fontSize: 18 }}>{ARCHITECT_TASKS.find((t) => t.id === selectedTask)?.icon}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#E2E8F0" }}>
                {ARCHITECT_TASKS.find((t) => t.id === selectedTask)?.label}
              </div>
              <div style={{ fontSize: 9, color: "#64748B" }}>
                {ARCHITECT_TASKS.find((t) => t.id === selectedTask)?.desc}
              </div>
            </div>
            {artifacts[selectedTask] && !approvalStates[selectedTask]?.match(/approved|revision/) && (
              <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                <button
                  onClick={() => handleApproval(selectedTask, "approved")}
                  style={{
                    padding: "6px 14px", borderRadius: 6, border: "1px solid #10B98140",
                    background: "#10B98115", color: "#10B981", cursor: "pointer",
                    fontSize: 11, fontFamily: "inherit", fontWeight: 600,
                  }}
                >
                  ✓ Approve
                </button>
                <button
                  onClick={() => handleApproval(selectedTask, "revision")}
                  style={{
                    padding: "6px 14px", borderRadius: 6, border: "1px solid #F59E0B40",
                    background: "#F59E0B15", color: "#F59E0B", cursor: "pointer",
                    fontSize: 11, fontFamily: "inherit", fontWeight: 600,
                  }}
                >
                  ↻ Request Revision
                </button>
              </div>
            )}
            {approvalStates[selectedTask] === "approved" && (
              <div style={{
                marginLeft: "auto", padding: "6px 14px", borderRadius: 6,
                background: "#10B98120", color: "#10B981", fontSize: 11, fontWeight: 600,
              }}>
                ✓ Architect Approved
              </div>
            )}
          </div>
        )}

        {/* Chat Messages */}
        <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
          {!selectedTask ? (
            <div style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              justifyContent: "center", height: "100%", color: "#334155", textAlign: "center",
            }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🏗️</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#475569", marginBottom: 8 }}>
                Architect's Workbench
              </div>
              <div style={{ fontSize: 12, maxWidth: 400, lineHeight: 1.6 }}>
                {brief.trim()
                  ? "Select a task from the sidebar to have your intern generate the specification."
                  : "Write your campaign brief in the sidebar, then select a task to begin."}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, i) => (
                <div
                  key={i}
                  style={{
                    marginBottom: 16,
                    padding: msg.role === "assistant" ? "16px 20px" : "12px 16px",
                    borderRadius: 10,
                    background: msg.role === "assistant" ? "#0D1117" : "#0D948810",
                    border: `1px solid ${msg.role === "assistant" ? "#1E293B" : "#0D948830"}`,
                    maxWidth: msg.role === "user" ? "85%" : "100%",
                    marginLeft: msg.role === "user" ? "auto" : 0,
                  }}
                >
                  <div style={{
                    fontSize: 9, letterSpacing: 2, marginBottom: 8,
                    color: msg.role === "assistant" ? "#7C3AED" : "#0D9488",
                    textTransform: "uppercase",
                  }}>
                    {msg.role === "assistant" ? "🤖 Intern" : "🏗️ Architect"}
                  </div>
                  <div>{msg.role === "assistant" ? renderMarkdown(msg.content) : (
                    <p style={{ fontSize: 12, color: "#CBD5E1", lineHeight: 1.6, margin: 0 }}>{msg.content}</p>
                  )}</div>
                </div>
              ))}
              {isLoading && (
                <div style={{
                  padding: 16, borderRadius: 10, background: "#0D1117",
                  border: "1px solid #1E293B", display: "flex", alignItems: "center", gap: 10,
                }}>
                  <div style={{ display: "flex", gap: 4 }}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} style={{
                        width: 6, height: 6, borderRadius: "50%", background: "#7C3AED",
                        animation: `bounce 1.2s infinite ${i * 0.2}s`,
                      }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: "#64748B" }}>Intern is working...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>

        {/* Follow-up Input */}
        {selectedTask && artifacts[selectedTask] && (
          <div style={{
            padding: "12px 20px", borderTop: "1px solid #1E293B", background: "#0D1117",
            display: "flex", gap: 8,
          }}>
            <input
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleFollowUp()}
              placeholder="Ask your intern to revise, clarify, or expand on something..."
              style={{
                flex: 1, padding: "10px 14px", borderRadius: 8,
                background: "#080C14", border: "1px solid #1E293B",
                color: "#E2E8F0", fontFamily: "inherit", fontSize: 12,
              }}
            />
            <button
              onClick={handleFollowUp}
              disabled={!followUp.trim() || isLoading}
              style={{
                padding: "10px 18px", borderRadius: 8, border: "none",
                background: followUp.trim() ? "#0D9488" : "#1E293B",
                color: "#fff", cursor: followUp.trim() ? "pointer" : "not-allowed",
                fontFamily: "inherit", fontSize: 12, fontWeight: 600,
              }}
            >
              Send
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-8px); }
        }
      `}</style>
    </div>
  );
}

export default ArchitectAgent;
