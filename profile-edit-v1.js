
import {
  supabase,
  getCurrentUser
} from "./backend.js?v=10";

const style = document.createElement("style");

style.textContent = `
#blProfileEdit {
  margin-top: 14px;
  padding: 18px;
  background: #f5f7fb;
  border-radius: 12px;
  color: #172033;
}
#blProfileEdit input,
#blProfileEdit select {
  display: block;
  box-sizing: border-box;
  width: 100%;
  padding: 12px;
  margin: 8px 0 16px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: white;
  color: #172033;
}
#blProfileEdit button {
  padding: 11px 16px;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  margin: 5px 5px 5px 0;
}
#blEditSave {
  background: #2563eb;
  color: white;
}
#blEditMessage,
#blDisplayMessage {
  font-size: 13px;
  margin-top: 10px;
}
#blPersonalDisplay {
  margin: 14px 0;
  padding: 14px;
  background: white;
  border: 1px solid #dbe2ea;
  border-radius: 10px;
}
.blDetailRow {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #e5e7eb;
  font-size: 14px;
}
.blDetailRow:last-child {
  border-bottom: 0;
}
.blDetailLabel {
  color: #64748b;
}
.blDetailValue {
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
`;

document.head.appendChild(style);

async function addProfileEditor() {
  const content = document.getElementById("blDashContent");
  const nameDisplay = document.getElementById("blDashName");

  if (!content || !nameDisplay) return;
  if (document.getElementById("blProfileEdit")) return;

  const editor = document.createElement("div");
  editor.id = "blProfileEdit";

  editor.innerHTML = `
    <h3>Personal Details</h3>

    <div id="blPersonalDisplay">
      <p id="blDisplayMessage">Loading your details...</p>

      <div class="blDetailRow">
        <span class="blDetailLabel">Full Name</span>
        <span class="blDetailValue" id="blViewName">—</span>
      </div>
      <div class="blDetailRow">
        <span class="blDetailLabel">City</span>
        <span class="blDetailValue" id="blViewCity">—</span>
      </div>
      <div class="blDetailRow">
        <span class="blDetailLabel">State</span>
        <span class="blDetailValue" id="blViewState">—</span>
      </div>
      <div class="blDetailRow">
        <span class="blDetailLabel">Mobile Number</span>
        <span class="blDetailValue" id="blViewMobile">—</span>
      </div>
      <div class="blDetailRow">
        <span class="blDetailLabel">Gender</span>
        <span class="blDetailValue" id="blViewGender">—</span>
      </div>
    </div>

    <button type="button" id="blEditOpen">
      Edit Personal Details
    </button>

    <div id="blEditForm" hidden>
      <label for="blEditName">Full Name</label>
      <input id="blEditName" type="text" maxlength="80"
        placeholder="Enter your full name">

      <label for="blEditCity">City</label>
      <input id="blEditCity" type="text" maxlength="80"
        placeholder="Enter your city">

      <label for="blEditState">State</label>
      <input id="blEditState" type="text" maxlength="80"
        placeholder="Enter your state">

      <label for="blEditMobile">Mobile Number</label>
      <input id="blEditMobile" type="tel" maxlength="15"
        placeholder="Enter mobile number">

      <label for="blEditGender">Gender</label>
      <select id="blEditGender">
        <option value="">Select gender</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
        <option value="Other">Other</option>
        <option value="Prefer not to say">Prefer not to say</option>
      </select>

      <p id="blEditMessage" role="status"></p>

      <button type="button" id="blEditSave">
        Save Changes
      </button>

      <button type="button" id="blEditCancel">
        Cancel
      </button>
    </div>
  `;

  content.appendChild(editor);

  const form = document.getElementById("blEditForm");
  const message = document.getElementById("blEditMessage");

  const fields = {
    full_name: document.getElementById("blEditName"),
    city: document.getElementById("blEditCity"),
    state: document.getElementById("blEditState"),
    mobile_number: document.getElementById("blEditMobile"),
    gender: document.getElementById("blEditGender")
  };

  async function loadDetails() {
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("Please sign in again.");
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, city, state, mobile_number, gender")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("Profile record not found.");

    document.getElementById("blViewName").textContent =
      data.full_name || "—";
    document.getElementById("blViewCity").textContent =
      data.city || "—";
    document.getElementById("blViewState").textContent =
      data.state || "—";
    document.getElementById("blViewMobile").textContent =
      data.mobile_number || "—";
    document.getElementById("blViewGender").textContent =
      data.gender || "—";

    fields.full_name.value = data.full_name || "";
    fields.city.value = data.city || "";
    fields.state.value = data.state || "";
    fields.mobile_number.value = data.mobile_number || "";
    fields.gender.value = data.gender || "";

    document.getElementById("blDisplayMessage").textContent = "";
    return data;
  }

  try {
    await loadDetails();
  } catch (error) {
    document.getElementById("blDisplayMessage").textContent =
      error.message || "Could not load details.";
  }

  document.getElementById("blEditOpen").onclick = async () => {
    form.hidden = false;
    message.textContent = "Loading details...";

    try {
      await loadDetails();
      message.textContent = "";
    } catch (error) {
      message.textContent = error.message;
    }
  };

  document.getElementById("blEditCancel").onclick = () => {
    form.hidden = true;
    message.textContent = "";
  };

  document.getElementById("blEditSave").onclick = async () => {
    const saveButton = document.getElementById("blEditSave");

    const updates = {
      full_name: fields.full_name.value.trim(),
      city: fields.city.value.trim() || null,
      state: fields.state.value.trim() || null,
      mobile_number: fields.mobile_number.value.trim() || null,
      gender: fields.gender.value || null
    };

    if (!updates.full_name) {
      message.textContent = "Please enter your full name.";
      return;
    }

    saveButton.disabled = true;
    message.textContent = "Saving your details...";

    try {
      const user = await getCurrentUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", user.id)
        .select();

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error("No profile was updated.");
      }

      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: updates.full_name }
      });

      if (authError) throw authError;

      document.getElementById("blDashName").textContent =
        updates.full_name;

      await loadDetails();

      message.textContent = "Personal details saved successfully!";

      setTimeout(() => {
        form.hidden = true;
      }, 1200);

    } catch (error) {
      message.textContent =
        error.message || "Could not save your details.";
    } finally {
      saveButton.disabled = false;
    }
  };
}

const observer = new MutationObserver(() => {
  addProfileEditor();
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

addProfileEditor();

console.log("BusLens Personal Details V4 loaded.");
