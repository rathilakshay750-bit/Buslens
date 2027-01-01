import { supabase, getCurrentUser } from "./backend.js?v=14";

const style = document.createElement("style");

style.textContent = `
#blOperatorModal {
  display:none;
  position:fixed;
  inset:0;
  z-index:100001;
  background:rgba(0,0,0,.75);
  padding:14px;
  overflow-y:auto;
  box-sizing:border-box;
}
#blOperatorModal.open { display:block; }
#blOperatorModal .op-panel {
  max-width:760px;
  margin:25px auto;
  padding:22px;
  border-radius:18px;
  background:var(--card,#fff);
  color:var(--text,#172033);
}
#blOperatorModal input,
#blOperatorModal select {
  display:block;
  box-sizing:border-box;
  width:100%;
  padding:12px;
  margin:7px 0 14px;
  border:1px solid #bbb;
  border-radius:8px;
}
#blOperatorModal label {
  display:block;
  font-weight:600;
  margin-top:10px;
}
#blOperatorModal button {
  cursor:pointer;
  border:0;
  border-radius:8px;
  padding:11px 15px;
  margin:5px 5px 5px 0;
}
#blOperatorModal .primary {
  background:#2563eb;
  color:white;
  font-weight:bold;
}
#blOperatorModal .op-card {
  padding:14px;
  margin:12px 0;
  border:1px solid #ddd;
  border-radius:12px;
}
#blOperatorModal .op-message {
  margin:12px 0;
  font-size:14px;
  overflow-wrap:anywhere;
}
#blOperatorModal .op-note {
  background:#eef4ff;
  color:#17366c;
  padding:13px;
  border-radius:10px;
  font-size:13px;
}
#blOperatorModal .op-status-badge {
  display:inline-flex;
  align-items:center;
  margin:8px 0 12px;
  padding:7px 12px;
  border-radius:999px;
  font-size:12px;
  font-weight:800;
  letter-spacing:.3px;
}
#blOperatorModal .op-status-pending {
  background:#fff3cd;
  color:#765400;
}
#blOperatorModal .op-status-approved {
  background:#d9f7e8;
  color:#12643c;
}
#blOperatorModal .op-status-rejected {
  background:#fee2e2;
  color:#991b1b;
}
#blOperatorModal .op-close {
  float:right;
}
`;

document.head.appendChild(style);

const modal = document.createElement("div");
modal.id = "blOperatorModal";

modal.innerHTML = `
<div class="op-panel">
  <button class="op-close" id="blOpClose">Close ✕</button>

  <h2>🚌 BusLens Operator Portal</h2>
  <p>Manage operator-submitted route and bus information.</p>

  <div class="op-note">
    This portal is only for authorised adult representatives
    of genuine bus operating businesses. Do not register
    unless you are authorised to represent an operator.
    All submissions require BusLens review. Submitted
    inventory is not independently verified and cannot
    currently be booked through BusLens.
  </div>

  <p class="op-message" id="blOpMessage" role="status">
    Checking account...
  </p>

  <div id="blOpContent"></div>
</div>
`;

document.body.appendChild(modal);

const content = document.getElementById("blOpContent");
const message = document.getElementById("blOpMessage");

function showMessage(text) {
  message.textContent = text;
}

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function field(form, labelText, name, type = "text", required = true) {
  const label = make("label", labelText);
  const input = document.createElement("input");

  input.name = name;
  input.type = type;
  input.required = required;

  if (type === "number") input.min = "0";

  label.appendChild(input);
  form.appendChild(label);

  return input;
}

function addButton(parent, text, callback, className = "") {
  const button = make("button", text, className);
  button.type = "button";
  button.addEventListener("click", callback);
  parent.appendChild(button);
  return button;
}

document.getElementById("blOpClose").onclick = () => {
  modal.classList.remove("open");
};

modal.addEventListener("click", event => {
  if (event.target === modal) {
    modal.classList.remove("open");
  }
});

async function loadPortal() {
  content.replaceChildren();
  showMessage("Checking account and application status...");

  try {
    const user = await getCurrentUser();

    if (!user) {
      showMessage("Please sign in to continue.");
      addButton(content, "Open sign-in", () => {
        modal.classList.remove("open");
        document.getElementById("blAccountButton")?.click();
      }, "primary");
      return;
    }

    const { data: operator, error } = await supabase
      .from("operators")
      .select("id,name,verification_status,created_at,reviewed_at")
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!operator) {
      showMessage("No operator application found. Registration is only for authorised adult representatives of genuine bus operating businesses.");
      showRegistrationForm(user);
      return;
    }

    const status = String(operator.verification_status || "").toLowerCase();
    showMessage("Your operator application details are shown below.");

    const statusCard = make("section");
    statusCard.className = "op-card";
    statusCard.appendChild(make("h3", operator.name || "Operator application"));

    if (["pending", "approved", "rejected"].includes(status)) {
      const statusLabel = status.toUpperCase();
      const statusBadge = make("span", statusLabel, "op-status-badge op-status-" + status);
      statusBadge.setAttribute("aria-label", "Application status: " + statusLabel);
      statusCard.appendChild(statusBadge);
    } else {
      showMessage("Operator application status is unrecognised. Please contact BusLens support.");
    }

    const submitted = operator.created_at
      ? new Date(operator.created_at).toLocaleString("en-IN")
      : "Not available";
    statusCard.appendChild(make("p", "Application submitted: " + submitted));

    if (status === "approved") {
      statusCard.appendChild(make("p", "Application approved. Operator inventory submission is enabled."));
      if (operator.reviewed_at) {
        statusCard.appendChild(make(
          "p",
          "Reviewed: " + new Date(operator.reviewed_at).toLocaleString("en-IN")
        ));
      }
      content.appendChild(statusCard);
      await showOperatorDashboard(operator, user);
      return;
    }

    if (status === "rejected") {
      statusCard.appendChild(make("p", "Application not approved."));
      if (operator.reviewed_at) {
        statusCard.appendChild(make(
          "p",
          "Decision date: " + new Date(operator.reviewed_at).toLocaleString("en-IN")
        ));
      }
      statusCard.appendChild(make(
        "p",
        "Please contact BusLens support before making any further submission. Do not create a duplicate application."
      ));
      content.appendChild(statusCard);
      return;
    }

    if (status === "pending") {
      statusCard.appendChild(make("p", "Your application is awaiting administrator review."));
      statusCard.appendChild(make(
        "p",
        "You cannot submit routes or bus trips until the application is approved."
      ));
      content.appendChild(statusCard);
      return;
    }

    statusCard.appendChild(make(
      "p",
      "The application has an unrecognised status. Please contact BusLens support."
    ));
    content.appendChild(statusCard);
  } catch (error) {
    showMessage(error.message || "Could not load the operator portal.");
  }
}


function showRegistrationForm(user) {
  content.replaceChildren();

  content.appendChild(make("h3", "BusLens Operator Registration"));
  content.appendChild(make(
    "p",
    "Submit genuine business details for administrator review."
  ));

  const form = document.createElement("form");

  const businessName = field(form, "Registered business / operator name", "name");
  const contactPerson = field(form, "Authorised adult representative", "contact_person");
  const phone = field(form, "Business contact number", "business_phone", "tel");
  const email = field(form, "Business email address", "business_email", "email");
  const website = field(form, "Official website (optional)", "website_url", "url", false);
  const cities = field(form, "Cities / routes operated", "operating_cities");
  const fleet = field(form, "Approximate fleet size", "fleet_size", "number");
  const registration = field(
  form,
  "Business registration reference (optional)",
  "registration_reference",
  "text",
  false
);

const evidenceTypeLabel = make("label", "Public business evidence source");
const evidenceType = document.createElement("select");
evidenceType.name = "evidence_reference_type";
evidenceType.required = true;

[
  ["", "Choose a source"],
  ["official_website", "Official business website"],
  ["public_registry", "Public business registry"],
  ["other_public_source", "Other public business source"]
].forEach(([value, label]) => {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = label;
  evidenceType.appendChild(option);
});

evidenceTypeLabel.appendChild(evidenceType);
form.appendChild(evidenceTypeLabel);

const evidenceUrl = field(
  form,
  "Public evidence reference URL (HTTPS)",
  "evidence_reference_url",
  "url",
  true
);

const evidenceDocumentLabel = make("label", "Supporting business evidence document (PDF, JPG or PNG; max 10 MB)");
const evidenceDocument = document.createElement("input");
evidenceDocument.type = "file";
evidenceDocument.name = "evidence_document";
evidenceDocument.accept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
evidenceDocument.required = true;
evidenceDocumentLabel.appendChild(evidenceDocument);
form.appendChild(evidenceDocumentLabel);
form.appendChild(make("p", "Upload a genuine business registration or other supporting document. It is stored privately and visible only to the applicant and authorised BusLens administrators."));

  fleet.min = "1";
  fleet.step = "1";

  const confirmation = document.createElement("input");
  confirmation.type = "checkbox";
  confirmation.required = true;

  const confirmLabel = make(
    "label",
    "I am an adult authorised representative of this genuine bus operating business, and these details are accurate."
  );
  confirmLabel.prepend(confirmation);
  form.appendChild(confirmLabel);

  const submit = make("button", "Submit application for review", "primary");
  submit.type = "submit";
  form.appendChild(submit);

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const fleetSize = Number(fleet.value);
    const phoneValue = phone.value.trim();

    if (!/^[0-9+\-\s()]{7,20}$/.test(phoneValue)) {
      showMessage("Please enter a valid business contact number.");
      return;
    }

    if (!Number.isInteger(fleetSize) || fleetSize < 1) {
      showMessage("Please enter a valid fleet size.");
      return;
    }
const evidenceUrlValue = evidenceUrl.value.trim();

if (
  !evidenceUrlValue ||
  !evidenceUrlValue.startsWith("https://") ||
  !["official_website", "public_registry", "other_public_source"].includes(evidenceType.value)
) {
  showMessage("Please provide a valid HTTPS public business evidence reference.");
  return;
}

const evidenceFile = evidenceDocument.files?.[0];
const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
if (!evidenceFile || !allowedTypes.includes(evidenceFile.type) || evidenceFile.size < 1 || evidenceFile.size > 10 * 1024 * 1024) {
  showMessage("Upload one PDF, JPG or PNG supporting document no larger than 10 MB.");
  return;
}

const fileBytes = new Uint8Array(await evidenceFile.slice(0, 8).arrayBuffer());
const isPdf = evidenceFile.type === "application/pdf" &&
  fileBytes.length >= 5 && String.fromCharCode(...fileBytes.slice(0, 5)) === "%PDF-";
const isJpeg = evidenceFile.type === "image/jpeg" &&
  fileBytes.length >= 3 && fileBytes[0] === 0xff && fileBytes[1] === 0xd8 && fileBytes[2] === 0xff;
const isPng = evidenceFile.type === "image/png" &&
  fileBytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((byte, index) => fileBytes[index] === byte);
if (!(isPdf || isJpeg || isPng)) {
  showMessage("The selected file does not match its declared PDF, JPG or PNG format.");
  return;
}

    submit.disabled = true;
    showMessage("Submitting your application...");

    let uploadedEvidencePath = null;
    try {
      const extension = evidenceFile.type === "application/pdf" ? "pdf" :
        evidenceFile.type === "image/jpeg" ? "jpg" : "png";
      uploadedEvidencePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("operator-verification-docs")
        .upload(uploadedEvidencePath, evidenceFile, {
          contentType: evidenceFile.type,
          cacheControl: "3600",
          upsert: false
        });
      if (uploadError) throw uploadError;

      const { error } = await supabase
        .from("operators")
        .insert({
          name: businessName.value.trim(),
          contact_person: contactPerson.value.trim(),
          business_phone: phoneValue,
          business_email: email.value.trim(),
          website_url: website.value.trim() || null,
          operating_cities: cities.value.trim(),
          fleet_size: fleetSize,
          registration_reference: registration.value.trim() || null,
          evidence_reference_url: evidenceUrlValue,
          evidence_reference_type: evidenceType.value,
          evidence_document_path: uploadedEvidencePath,
          review_notes: null,
          owner_user_id: user.id,
          verification_status: "pending"
        });

      if (error) throw error;
      uploadedEvidencePath = null;

      showMessage(
        "Application submitted successfully. Your status is PENDING until BusLens administrator review."
      );

      await loadPortal();
    } catch (error) {
      if (uploadedEvidencePath) {
        await supabase.storage
          .from("operator-verification-docs")
          .remove([uploadedEvidencePath])
          .catch(() => {});
      }
      showMessage(error.message || "Could not submit your application.");
      submit.disabled = false;
    }
  });

  content.appendChild(form);
}


async function showOperatorDashboard(operator, user) {
  content.replaceChildren();

  content.appendChild(make("h3", operator.name));
  content.appendChild(make("p", "Status: Approved"));

  const routeSection = make("section");
  routeSection.className = "op-card";
  routeSection.appendChild(make("h3", "Add a route"));

  const routeForm = document.createElement("form");

  const source = field(routeForm, "Departure city", "source");
  const destination = field(routeForm, "Destination city", "destination");

  const routeSubmit = make("button", "Save route", "primary");
  routeSubmit.type = "submit";
  routeForm.appendChild(routeSubmit);

  routeForm.addEventListener("submit", async event => {
    event.preventDefault();
    routeSubmit.disabled = true;
    showMessage("Saving route...");

    try {
      const { error } = await supabase.from("routes").insert({
        source: source.value.trim(),
        destination: destination.value.trim(),
        owner_user_id: user.id
      });

      if (error) throw error;

      showMessage("Route submitted successfully.");
      await showOperatorDashboard(operator, user);
    } catch (error) {
      showMessage(error.message || "Could not save route.");
      routeSubmit.disabled = false;
    }
  });

  routeSection.appendChild(routeForm);
  content.appendChild(routeSection);

  const tripSection = make("section");
  tripSection.className = "op-card";
  tripSection.appendChild(make("h3", "Add bus trip"));

  const tripForm = document.createElement("form");

  const routeSelect = document.createElement("select");
  routeSelect.required = true;
  routeSelect.innerHTML = '<option value="">Loading routes...</option>';

  const routeLabel = make("label", "Select route");
  routeLabel.appendChild(routeSelect);
  tripForm.appendChild(routeLabel);

  const departure = field(tripForm, "Departure date and time", "departure", "datetime-local");
  const arrival = field(tripForm, "Arrival date and time", "arrival", "datetime-local");

  const busType = document.createElement("select");
  [
    ["AC Sleeper", "AC Sleeper"],
    ["Non-AC Sleeper", "Non-AC Sleeper"],
    ["AC Seater", "AC Seater"],
    ["Non-AC Seater", "Non-AC Seater"],
    ["Semi-Sleeper", "Semi-Sleeper"]
  ].forEach(([label, value]) => {
    const option = document.createElement("option");
    option.textContent = label;
    option.value = value;
    busType.appendChild(option);
  });

  const busLabel = make("label", "Bus type");
  busLabel.appendChild(busType);
  tripForm.appendChild(busLabel);

  const category = document.createElement("select");
  [
    ["Seater", "seater"],
    ["Sleeper", "sleeper"],
    ["Semi-sleeper", "semi-sleeper"]
  ].forEach(([label, value]) => {
    const option = document.createElement("option");
    option.textContent = label;
    option.value = value;
    category.appendChild(option);
  });

  const categoryLabel = make("label", "Seat category");
  categoryLabel.appendChild(category);
  tripForm.appendChild(categoryLabel);

  const seats = field(tripForm, "Available seats", "seats", "number");
  const fare = field(tripForm, "Fare in INR", "fare", "number");

  const ac = document.createElement("input");
  ac.type = "checkbox";

  const acLabel = make("label", "Air-conditioned bus");
  acLabel.prepend(ac);
  tripForm.appendChild(acLabel);

  const tripSubmit = make("button", "Submit bus trip", "primary");
  tripSubmit.type = "submit";
  tripForm.appendChild(tripSubmit);

  tripForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!routeSelect.value) {
      showMessage("Please select a route.");
      return;
    }

    const departureDate = new Date(departure.value);
    const arrivalDate = new Date(arrival.value);

    if (
      !Number.isFinite(departureDate.getTime()) ||
      !Number.isFinite(arrivalDate.getTime()) ||
      arrivalDate <= departureDate
    ) {
      showMessage("Please enter valid departure and arrival times.");
      return;
    }

    if (
      !Number.isInteger(Number(seats.value)) ||
      Number(seats.value) <= 0 ||
      !Number.isFinite(Number(fare.value)) ||
      Number(fare.value) < 0
    ) {
      showMessage("Please enter valid seat and fare values.");
      return;
    }

    tripSubmit.disabled = true;
    showMessage("Submitting bus trip...");

    try {
      const { error } = await supabase.from("bus_trips").insert({
        operator_id: operator.id,
        route_id: routeSelect.value,
        departure_time: departureDate.toISOString(),
        arrival_time: arrivalDate.toISOString(),
        bus_type: busType.value,
        seat_category: category.value,
        available_seats: Number(seats.value),
        fare: Number(fare.value),
        currency: "INR",
        is_ac: ac.checked,
        data_source: "OPERATOR_SUBMITTED"
      });

      if (error) throw error;

      showMessage("Trip submitted. It is not live-verified or bookable.");
      await loadTrips(operator);
    } catch (error) {
      showMessage(error.message || "Could not submit trip.");
    } finally {
      tripSubmit.disabled = false;
    }
  });

  tripSection.appendChild(tripForm);
  content.appendChild(tripSection);

  try {
    const { data: routes, error } = await supabase
      .from("routes")
      .select("id,source,destination")
      .eq("owner_user_id", user.id)
      .order("source");

    if (error) throw error;

    routeSelect.replaceChildren();

    if (!routes?.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Add a route first";
      routeSelect.appendChild(option);
      tripSubmit.disabled = true;
    } else {
      routes.forEach(route => {
        const option = document.createElement("option");
        option.value = route.id;
        option.textContent = route.source + " → " + route.destination;
        routeSelect.appendChild(option);
      });
    }
  } catch (error) {
    showMessage("Could not load routes: " + error.message);
  }

  const tripsSection = make("section");
  tripsSection.className = "op-card";
  tripsSection.appendChild(make("h3", "Your submitted trips"));
  tripsSection.id = "blOpTrips";
  content.appendChild(tripsSection);

  await loadTrips(operator);
}

async function loadTrips(operator) {
  const section = document.getElementById("blOpTrips");
  if (!section) return;

  section.replaceChildren();
  section.appendChild(make("h3", "Your submitted trips"));

  const { data, error } = await supabase
    .from("bus_trips")
    .select("id,departure_time,arrival_time,bus_type,available_seats,fare,currency,routes(source,destination)")
    .eq("operator_id", operator.id)
    .eq("data_source", "OPERATOR_SUBMITTED")
    .order("departure_time", { ascending: true });

  if (error) {
    section.appendChild(make("p", error.message));
    return;
  }

  if (!data?.length) {
    section.appendChild(make("p", "No submitted trips yet."));
    return;
  }

  data.forEach(trip => {
    const card = make("div");
    card.className = "op-card";

    card.appendChild(make(
      "strong",
      (trip.routes?.source || "Unknown") + " → " +
      (trip.routes?.destination || "Unknown")
    ));

    card.appendChild(make("p", trip.bus_type || "Bus"));
    card.appendChild(make("p", "Fare: ₹" + trip.fare));
    card.appendChild(make("p", "Available seats: " + trip.available_seats));
    card.appendChild(make(
      "p",
      "Departure: " + new Date(trip.departure_time).toLocaleString()
    ));
    card.appendChild(make(
      "p",
      "Status: OPERATOR-SUBMITTED · NOT LIVE VERIFIED · NOT BOOKABLE"
    ));

    section.appendChild(card);
  });
}

function addPortalButton() {
  if (document.getElementById("blOperatorButton")) return;
  const footer = document.querySelector(".footer-bottom");
  if (!footer) return;
  const button = make("button", "For bus operators", "bl-footer-operator-link");
  button.id = "blOperatorButton";
  button.type = "button";
  button.addEventListener("click", async () => {
    modal.classList.add("open");
    await loadPortal();
  });
  footer.appendChild(button);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", addPortalButton);
} else {
  addPortalButton();
}

console.log("BusLens Operator Portal loaded.");
