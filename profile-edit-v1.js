
import { supabase, getCurrentUser, getUserProfile } from "./backend.js";

const style = document.createElement("style");

style.textContent = `
#blProfileEdit {
  margin-top: 14px;
  padding: 16px;
  background: #f5f7fb;
  border-radius: 12px;
}
#blProfileEdit input {
  box-sizing: border-box;
  width: 100%;
  padding: 12px;
  margin: 8px 0 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
}
#blProfileEdit button {
  padding: 11px 16px;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  margin-right: 8px;
}
#blEditSave {
  background: #2563eb;
  color: white;
}
#blEditMessage {
  font-size: 13px;
  margin-top: 10px;
}
`;

document.head.appendChild(style);

function addProfileEditor() {
  const content = document.getElementById("blDashContent");
  const nameDisplay = document.getElementById("blDashName");

  if (!content || !nameDisplay) return;

  if (document.getElementById("blProfileEdit")) return;

  const editor = document.createElement("div");
  editor.id = "blProfileEdit";

  editor.innerHTML = `
    <h3>Edit Profile</h3>

    <button type="button" id="blEditOpen">
      Edit My Profile
    </button>

    <div id="blEditForm" hidden>
      <label for="blEditName">Full Name</label>

      <input
        id="blEditName"
        type="text"
        maxlength="80"
        placeholder="Enter your full name"
      >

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
  const nameInput = document.getElementById("blEditName");
  const message = document.getElementById("blEditMessage");

  document.getElementById("blEditOpen").onclick = async () => {
    try {
      const profile = await getUserProfile();

      nameInput.value = profile?.full_name || "";
      message.textContent = "";
      form.hidden = false;
    } catch (error) {
      message.textContent = error.message;
      form.hidden = false;
    }
  };

  document.getElementById("blEditCancel").onclick = () => {
    form.hidden = true;
    message.textContent = "";
  };

  document.getElementById("blEditSave").onclick = async () => {
    const fullName = nameInput.value.trim();
    const saveButton = document.getElementById("blEditSave");

    if (!fullName) {
      message.textContent = "Please enter your full name.";
      return;
    }

    saveButton.disabled = true;
    message.textContent = "Saving...";

    try {
      const user = await getCurrentUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", user.id);

      if (error) throw error;

      await supabase.auth.updateUser({
        data: { full_name: fullName }
      });

      nameDisplay.textContent = fullName;
      message.textContent = "Profile updated successfully!";
      form.hidden = true;

    } catch (error) {
      message.textContent = error.message || "Could not update profile.";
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

console.log("BusLens Profile Editor loaded.");
