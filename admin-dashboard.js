
import { supabase, getCurrentUser } from "./backend.js?v=14";

const style = document.createElement("style");
style.textContent = `
#blAdminModal{display:none;position:fixed;inset:0;z-index:100002;background:rgba(3,10,25,.78);padding:14px;overflow:auto}
#blAdminModal.open{display:block}
#blAdminModal .admin-panel{max-width:850px;margin:24px auto;background:var(--surface,#fff);color:var(--text,#17243d);border-radius:20px;padding:22px}
#blAdminModal .admin-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
#blAdminModal .admin-note{padding:12px 14px;border-radius:12px;background:var(--surface2,#eef3fb);font-size:13px;color:var(--muted,#526078)}
#blAdminModal .admin-status{font-size:13px;min-height:22px;margin:12px 0}
#blAdminModal .admin-card{border:1px solid var(--line,#ddd);border-radius:14px;padding:15px;margin:12px 0}
#blAdminModal .admin-card h3{margin:0 0 7px}
#blAdminModal .admin-meta{font-size:12px;color:var(--muted,#667);overflow-wrap:anywhere}
#blAdminModal .admin-checklist{margin:14px 0;padding:12px;border:1px solid var(--line,#ddd);border-radius:12px}
#blAdminModal .admin-checklist label{display:flex;gap:9px;align-items:flex-start;margin:10px 0;font-size:13px}
#blAdminModal .admin-checklist input{margin-top:3px}
#blAdminModal button{border:0;border-radius:9px;padding:10px 14px;font-weight:800;cursor:pointer;margin:5px 6px 0 0}
#blAdminModal button:disabled{opacity:.5;cursor:not-allowed}
#blAdminModal .admin-primary{background:#155eef;color:#fff}
#blAdminModal .admin-reject{background:#fee2e2;color:#991b1b}
#blAdminModal .admin-close{background:var(--surface2,#e8edf5);color:var(--text,#17243d)}
#blAdminModal textarea,#blAdminModal input,#blAdminModal select{font:inherit}
#blAdminButton{background:#ffffff12;color:#fff;border:1px solid #ffffff30;padding:9px 13px;border-radius:12px;font-size:12px;font-weight:800}
`;
document.head.appendChild(style);

const modal = document.createElement("div");
modal.id = "blAdminModal";
modal.innerHTML = `
<section class="admin-panel" role="dialog" aria-modal="true">
 <div class="admin-head">
  <h2>BusLens · Admin Review</h2>
  <button class="admin-close" id="blAdminClose" type="button">Close ✕</button>
 </div>
 <p class="admin-note">
  Restricted administrator area. Review genuine operator applications
  before granting access. Approval does not independently verify inventory
  or make trips bookable.
 </p>
 <p class="admin-status" id="blAdminStatus" role="status">Checking access…</p>
 <div id="blAdminList"></div>
</section>`;
document.body.appendChild(modal);

const status = modal.querySelector("#blAdminStatus");
const list = modal.querySelector("#blAdminList");

const close = () => modal.classList.remove("open");

modal.querySelector("#blAdminClose").addEventListener("click", close);

modal.addEventListener("click", event => {
  if (event.target === modal) close();
});

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function callAdmin(action, extra = {}) {
  const { data, error } = await supabase.functions.invoke(
    "buslens-admin-review",
    { body: { action, ...extra } }
  );

  if (error) throw new Error(error.message || "Admin request failed.");
  if (data?.error) throw new Error(data.error);

  return data;
}

async function loadApplications() {
  list.replaceChildren();
  status.textContent = "Verifying administrator access…";

  try {
    const user = await getCurrentUser();

    if (!user) {
      status.textContent =
        "Please sign in with an authorised administrator account.";
      return;
    }

    const data = await callAdmin("list", {
      auditPage: 1,
      auditPageSize: 50
    });

    const allAuditHistory = [...(data.auditHistory || [])];

    for (let page = 2; page <= (data.auditTotalPages || 1); page++) {
      const pageData = await callAdmin("list", {
        auditPage: page,
        auditPageSize: 50
      });

      allAuditHistory.push(...(pageData.auditHistory || []));
    }

    const rows = Array.isArray(data.applications)
      ? data.applications
      : [];

    const pending = rows.filter(
      app => app.verification_status === "pending"
    );

    // Analytics
    const approvedCount = rows.filter(
      app => app.verification_status === "approved"
    ).length;

    const rejectedCount = rows.filter(
      app => app.verification_status === "rejected"
    ).length;

    const pendingCount = pending.length;
    const totalCount = rows.length;
    const reviewedCount = approvedCount + rejectedCount;

    const approvalRate = reviewedCount
      ? Math.round((approvedCount / reviewedCount) * 100)
      : 0;

    const analytics = node("section", undefined, "admin-card");
    analytics.appendChild(
      node("h3", "Operator Application Analytics")
    );

    const metrics = node("div");
    metrics.style.cssText =
      "display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px;margin:14px 0;";

    [
      ["Total applications", totalCount, "#155eef"],
      ["Pending", pendingCount, "#b7791f"],
      ["Approved", approvedCount, "#087c51"],
      ["Rejected", rejectedCount, "#b42318"]
    ].forEach(([label, value, color]) => {
      const metric = node("div");
      metric.style.cssText =
        "padding:15px;border:1px solid var(--line,#ddd);border-radius:12px;";

      const number = node("strong", String(value));
      number.style.cssText =
        `display:block;font-size:26px;color:${color};margin-bottom:5px;`;

      metric.append(
        number,
        node("span", label, "admin-meta")
      );

      metrics.appendChild(metric);
    });

    analytics.appendChild(metrics);

    analytics.appendChild(node(
      "p",
      `Approval rate among reviewed applications: ${approvalRate}%`,
      "admin-meta"
    ));

    [
      ["Pending", pendingCount, "#b7791f"],
      ["Approved", approvedCount, "#087c51"],
      ["Rejected", rejectedCount, "#b42318"]
    ].forEach(([label, value, color]) => {
      const line = node("div");
      line.style.cssText = "margin:12px 0;";

      const caption = node(
        "div",
        `${label}: ${value} (${totalCount ? Math.round(value / totalCount * 100) : 0}%)`,
        "admin-meta"
      );

      const track = node("div");
      track.style.cssText =
        "height:10px;background:var(--surface2,#eef3fb);border-radius:20px;overflow:hidden;margin-top:5px;";

      const fill = node("div");
      fill.style.cssText =
        `height:100%;width:${totalCount ? value / totalCount * 100 : 0}%;background:${color};border-radius:20px;`;

      track.appendChild(fill);
      line.append(caption, track);
      analytics.appendChild(line);
    });

    analytics.appendChild(node("h3", "Recent Review Activity"));

    const recentReviews = rows
      .filter(app =>
        ["approved", "rejected"].includes(app.verification_status)
      )
      .sort((a, b) =>
        new Date(b.reviewed_at || 0) -
        new Date(a.reviewed_at || 0)
      )
      .slice(0, 5);

    if (!recentReviews.length) {
      analytics.appendChild(node(
        "p",
        "No completed operator reviews yet.",
        "admin-meta"
      ));
    } else {
      recentReviews.forEach(app => {
        analytics.appendChild(node(
          "p",
          `${app.name || "Operator"} — ${String(app.verification_status).toUpperCase()} — ${
            app.reviewed_at
              ? new Date(app.reviewed_at).toLocaleString()
              : "Date unavailable"
          }`,
          "admin-meta"
        ));
      });
    }

    list.appendChild(analytics);

    status.textContent =
      `Loaded ${rows.length} application(s) · ${pending.length} pending review.`;

    if (!rows.length) {
      list.appendChild(node("p", "No operator applications found."));
    }

    const pendingRows = rows.filter(
      app => app.verification_status === "pending"
    );

    const reviewedRows = rows.filter(
      app => ["approved", "rejected"].includes(app.verification_status)
    );

    if (pendingRows.length) {
      list.appendChild(node("h3", "Pending applications"));
    }

    if (!pendingRows.length && reviewedRows.length) {
      list.appendChild(node("h3", "Review history"));
    }

    [...pendingRows, ...reviewedRows].forEach((app, index) => {
      if (
        index === pendingRows.length &&
        pendingRows.length &&
        reviewedRows.length
      ) {
        list.appendChild(node("h3", "Review history"));
      }

      const card = node("article", undefined, "admin-card");

      card.appendChild(
        node("h3", app.name || "Unnamed operator")
      );

      card.appendChild(node(
        "p",
        "Status: " +
          String(app.verification_status || "unknown").toUpperCase()
      ));

      card.appendChild(node(
        "p",
        "Submitted: " +
          (app.created_at
            ? new Date(app.created_at).toLocaleString()
            : "Not available"),
        "admin-meta"
      ));

      const details = [
        ["Authorised representative", app.contact_person],
        ["Business phone", app.business_phone],
        ["Business email", app.business_email],
        ["Official website", app.website_url],
        ["Operating cities / routes", app.operating_cities],
        ["Fleet size", app.fleet_size],
        ["Registration reference", app.registration_reference],
        ["Evidence source", app.evidence_reference_type],
        ["Evidence reference URL", app.evidence_reference_url],
        ["Reviewed by", app.reviewed_by],
        [
          "Reviewed at",
          app.reviewed_at
            ? new Date(app.reviewed_at).toLocaleString()
            : "Not reviewed yet"
        ],
        ["Review notes", app.review_notes]
      ];

      details.forEach(([label, value]) => {
        card.appendChild(node(
          "p",
          `${label}: ${
            value === null || value === undefined || value === ""
              ? "Not provided"
              : value
          }`,
          "admin-meta"
        ));
      });

      card.appendChild(node(
        "p",
        "Private supporting document: " + (app.evidence_document_path ? "Uploaded" : "Not provided"),
        "admin-meta"
      ));

      if (app.evidence_document_path) {
        const documentButton = node(
          "button",
          "Open private supporting document",
          "admin-primary"
        );
        documentButton.type = "button";
        documentButton.addEventListener("click", async () => {
          const documentWindow = window.open("about:blank", "_blank");
          if (!documentWindow) {
            status.textContent = "Pop-up blocked. Allow pop-ups for this site, then try again.";
            return;
          }
          documentWindow.opener = null;
          documentWindow.document.title = "BusLens private verification document";
          documentWindow.document.body.textContent = "Preparing secure document link…";
          documentButton.disabled = true;
          status.textContent = "Creating a temporary private document link…";
          try {
            const { data, error } = await supabase.storage
              .from("operator-verification-docs")
              .createSignedUrl(app.evidence_document_path, 300);
            if (error) throw error;
            if (!data?.signedUrl) throw new Error("Could not create a secure document link.");
            documentWindow.location.replace(data.signedUrl);
            status.textContent = "Private document link created. It expires in 5 minutes.";
          } catch (error) {
            documentWindow.close();
            status.textContent = error.message || "Could not open the private document.";
          } finally {
            documentButton.disabled = false;
          }
        });
        card.appendChild(documentButton);
      }

      if (!app.owner_user_id) {
        card.appendChild(node(
          "p",
          "No registered account is linked. This record cannot be approved.",
          "admin-meta"
        ));
      }

      if (
        app.verification_status === "pending" &&
        app.owner_user_id
      ) {
        const checklist = node(
          "div",
          undefined,
          "admin-checklist"
        );

        checklist.appendChild(
          node("strong", "Operator review checklist")
        );

        const reviewNotes = document.createElement("textarea");
        reviewNotes.placeholder =
          "For approval: record the public source checked. For rejection: explain the reason.";
        reviewNotes.maxLength = 2000;
        reviewNotes.required = true;
        reviewNotes.style.cssText =
          "width:100%;min-height:90px;padding:10px;margin:10px 0;border:1px solid var(--line,#ddd);border-radius:9px;box-sizing:border-box;";

        checklist.appendChild(reviewNotes);

        const checks = [
          "Business identity has been independently verified.",
          "The representative's identity and authority to represent the business have been confirmed.",
          "Business contact details have been independently confirmed.",
          "Available business registration evidence has been reviewed, or its absence has been documented."
        ];

        const inputs = checks.map(description => {
          const label = node("label");
          const checkbox = document.createElement("input");

          checkbox.type = "checkbox";

          label.append(
            checkbox,
            document.createTextNode(description)
          );

          checklist.appendChild(label);
          return checkbox;
        });

        const approve = node(
          "button",
          "Approve application",
          "admin-primary"
        );

        const reject = node(
          "button",
          "Reject application",
          "admin-reject"
        );

        approve.type = reject.type = "button";
        approve.disabled = true;

        function updateApproval() {
          approve.disabled = !inputs.every(input => input.checked);
        }

        inputs.forEach(input => {
          input.addEventListener("change", updateApproval);
        });

        approve.addEventListener("click", () => {
          if (!inputs.every(input => input.checked)) {
            status.textContent =
              "Complete all four verification checks before approving.";
            return;
          }

          if (!reviewNotes.value.trim()) {
            status.textContent =
              "Please enter reviewer notes before approving.";
            reviewNotes.focus();
            return;
          }

          const verificationChecks = {
            businessIdentityVerified: inputs[0].checked,
            representativeAuthorityVerified: inputs[1].checked,
            contactDetailsVerified: inputs[2].checked,
            registrationEvidenceReviewed: inputs[3].checked
          };

          review(
            app.id,
            "approved",
            approve,
            reject,
            verificationChecks,
            {
              evidenceReferenceUrl: app.evidence_reference_url,
              evidenceReferenceType: app.evidence_reference_type,
              reviewNotes: reviewNotes.value.trim()
            }
          );
        });

        reject.addEventListener("click", () => {
          if (!reviewNotes.value.trim()) {
            status.textContent =
              "Please enter reviewer notes explaining the rejection.";
            reviewNotes.focus();
            return;
          }

          review(
            app.id,
            "rejected",
            reject,
            approve,
            null,
            {
              reviewNotes: reviewNotes.value.trim()
            }
          );
        });

        card.append(checklist, approve, reject);
      }

      list.appendChild(card);
    });

    // Permanent review audit history
    const auditRows = allAuditHistory;

    list.appendChild(
      node("h3", "Permanent review audit history")
    );

    const auditControls = node("div", undefined, "admin-card");

    const auditSearch = document.createElement("input");
    auditSearch.type = "search";
    auditSearch.placeholder = "Search operator name...";
    auditSearch.setAttribute(
      "aria-label",
      "Search audit history by operator name"
    );
    auditSearch.style.cssText =
      "width:100%;padding:12px;border:1px solid var(--line,#ddd);border-radius:9px;margin-bottom:10px;";

    const auditFilter = document.createElement("select");
    auditFilter.setAttribute(
      "aria-label",
      "Filter audit history by decision"
    );
    auditFilter.style.cssText =
      "width:100%;padding:12px;border:1px solid var(--line,#ddd);border-radius:9px;";

    [
      ["all", "All decisions"],
      ["approved", "Approved only"],
      ["rejected", "Rejected only"]
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      auditFilter.appendChild(option);
    });

    const auditResults = node("div");

    const pagination = node("div", undefined, "admin-card");
    pagination.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;";

    const previousButton = node(
      "button",
      "← Previous",
      "admin-close"
    );

    const nextButton = node(
      "button",
      "Next →",
      "admin-primary"
    );

    const pageInfo = node("span", "", "admin-meta");

    previousButton.type = nextButton.type = "button";

    pagination.append(previousButton, pageInfo, nextButton);

    const exportButton = node(
      "button",
      "Export Audit CSV",
      "admin-primary"
    );
    exportButton.type = "button";

    auditControls.append(
      auditSearch,
      auditFilter,
      exportButton
    );

    list.append(
      auditControls,
      auditResults,
      pagination
    );

    const pageSize = 10;
    let currentPage = 1;

    function getFilteredAuditRows() {
      const searchTerm =
        auditSearch.value.trim().toLowerCase();

      const decisionFilter = auditFilter.value;

      return auditRows.filter(entry => {
        const name = String(
          entry.operator_name || ""
        ).toLowerCase();

        const decision = String(
          entry.decision || ""
        ).toLowerCase();

        return name.includes(searchTerm) &&
          (
            decisionFilter === "all" ||
            decision === decisionFilter
          );
      });
    }

    function renderAuditHistory() {
      auditResults.replaceChildren();

      const filteredRows = getFilteredAuditRows();

      const totalPages = Math.max(
        1,
        Math.ceil(filteredRows.length / pageSize)
      );

      currentPage = Math.min(currentPage, totalPages);

      const start = (currentPage - 1) * pageSize;

      const pageRows = filteredRows.slice(
        start,
        start + pageSize
      );

      auditResults.appendChild(node(
        "p",
        `${filteredRows.length} review record(s) found.`,
        "admin-meta"
      ));

      if (!filteredRows.length) {
        auditResults.appendChild(node(
          "p",
          auditRows.length === 0
            ? "No review history available yet. Completed operator reviews will appear here."
            : "No matching review records found.",
          "admin-meta"
        ));
      }

      pageRows.forEach(entry => {
        const auditCard = node(
          "article",
          undefined,
          "admin-card"
        );

        auditCard.appendChild(node(
          "h3",
          entry.operator_name || "Operator"
        ));

        auditCard.appendChild(node(
          "p",
          "Decision: " +
            String(entry.decision || "").toUpperCase()
        ));

        auditCard.appendChild(node(
          "p",
          "Reviewer ID: " +
            (entry.reviewer_id || "Not available"),
          "admin-meta"
        ));

        auditCard.appendChild(node(
          "p",
          "Reviewed at: " +
            (entry.reviewed_at
              ? new Date(entry.reviewed_at).toLocaleString()
              : "Not available"),
          "admin-meta"
        ));

        auditCard.appendChild(node(
          "p",
          "Evidence source: " +
            (entry.evidence_reference_type || "Not available"),
          "admin-meta"
        ));

        auditCard.appendChild(node(
          "p",
          "Evidence URL: " +
            (entry.evidence_reference_url || "Not available"),
          "admin-meta"
        ));

        auditCard.appendChild(node(
          "p",
          "Reviewer notes: " +
            (entry.review_notes || "Not provided"),
          "admin-meta"
        ));

        if (
          entry.decision === "approved" &&
          entry.verification_checks
        ) {
          auditCard.appendChild(
            node("strong", "Verification confirmations")
          );

          const labels = {
            businessIdentityVerified: "Business identity verified",
            representativeAuthorityVerified: "Representative authority verified",
            contactDetailsVerified: "Contact details verified",
            registrationEvidenceReviewed: "Registration evidence reviewed"
          };

          Object.entries(labels).forEach(([key, label]) => {
            auditCard.appendChild(node(
              "p",
              label + ": " +
                (
                  entry.verification_checks[key] === true
                    ? "Confirmed"
                    : "Not confirmed"
                ),
              "admin-meta"
            ));
          });
        }

        auditResults.appendChild(auditCard);
      });

      pageInfo.textContent =
        `Page ${currentPage} of ${totalPages}`;

      previousButton.disabled = currentPage === 1;
      nextButton.disabled = currentPage >= totalPages;
    }

    // CSV export
    exportButton.addEventListener("click", () => {
      const filteredRows = getFilteredAuditRows();

      const headers = [
        "Operator Name",
        "Decision",
        "Reviewer ID",
        "Reviewed At",
        "Business Identity Verified",
        "Representative Authority Verified",
        "Contact Details Verified",
        "Registration Evidence Reviewed",
        "Evidence Source",
        "Evidence Reference URL",
        "Reviewer Notes"
      ];

      const csvCell = value => {
        let text = String(value ?? "");

        // Prevent spreadsheet formula execution.
        if (/^[=+\-@]/.test(text)) {
          text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
      };

      const csvRows = filteredRows.map(entry => {
        const checks = entry.verification_checks || {};

        return [
          entry.operator_name || "Operator",
          entry.decision || "",
          entry.reviewer_id || "",
          entry.reviewed_at || "",
          checks.businessIdentityVerified === true
            ? "Confirmed"
            : "Not confirmed",
          checks.representativeAuthorityVerified === true
            ? "Confirmed"
            : "Not confirmed",
          checks.contactDetailsVerified === true
            ? "Confirmed"
            : "Not confirmed",
          checks.registrationEvidenceReviewed === true
            ? "Confirmed"
            : "Not confirmed",
          entry.evidence_reference_type || "",
          entry.evidence_reference_url || "",
          entry.review_notes || ""
        ];
      });

      const csv = [headers, ...csvRows]
        .map(row => row.map(csvCell).join(","))
        .join("\r\n");

      const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        "BusLens-Operator-Audit-" +
        new Date().toISOString().slice(0, 10) +
        ".csv";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      status.textContent =
        `Exported ${filteredRows.length} audit record(s) to CSV.`;
    });

    previousButton.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage--;
        renderAuditHistory();
      }
    });

    nextButton.addEventListener("click", () => {
      currentPage++;
      renderAuditHistory();
    });

    auditSearch.addEventListener("input", () => {
      currentPage = 1;
      renderAuditHistory();
    });

    auditFilter.addEventListener("change", () => {
      currentPage = 1;
      renderAuditHistory();
    });

    renderAuditHistory();

  } catch (error) {
    status.textContent =
      error.message || "Could not load applications.";

    list.appendChild(node(
      "p",
      "Only an account with the protected Supabase app_metadata role set to admin can use this dashboard."
    ));
  }
}

async function review(
  operatorId,
  decision,
  button,
  other,
  verificationChecks = null,
  reviewDetails = {}
) {
  const prompt = decision === "approved"
    ? "Approve only after independently verifying the business and its representative."
    : "Reject this operator application using the reason entered in reviewer notes?";

  if (!confirm(prompt)) return;

  button.disabled = true;
  other.disabled = true;

  status.textContent = "Saving review decision…";

  try {
    await callAdmin("review", {
      operatorId,
      decision,
      ...(verificationChecks ? { verificationChecks } : {}),
      ...reviewDetails
    });

    status.textContent =
      "Application " + decision + ".";

    await loadApplications();

  } catch (error) {
    status.textContent =
      error.message || "Review failed.";

    button.disabled = false;
    other.disabled = false;
  }
}

function syncAdminButton(user) {
  const existing = document.getElementById("blAdminButton");
  const isAdmin = user?.app_metadata?.role === "admin";
  if (!isAdmin) {
    existing?.remove();
    return;
  }

  // Keep privileged tools inside the signed-in account area, never in the public header.
  const accountHeader = document.querySelector("#blDashboard .dash-header");
  if (!accountHeader) return;
  if (existing) return;

  const button = node("button", "Admin Review");
  button.id = "blAdminButton";
  button.type = "button";
  button.style.cssText = "margin:10px 8px 0 0;background:#ffffff;color:#17366c;border:0;border-radius:10px;padding:10px 14px;font-weight:800;cursor:pointer;";
  button.addEventListener("click", async () => {
    modal.classList.add("open");
    await loadApplications();
  });
  accountHeader.appendChild(button);
}

async function refreshAdminButton() {
  try {
    syncAdminButton(await getCurrentUser());
  } catch (error) {
    syncAdminButton(null);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", refreshAdminButton);
} else {
  refreshAdminButton();
}

supabase.auth.onAuthStateChange((_event, session) => {
  syncAdminButton(session?.user || null);
});

console.log("BusLens Admin Review dashboard loaded.");
