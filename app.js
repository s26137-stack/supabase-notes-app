(() => {
  const authView = document.getElementById("auth-view");
  const notesView = document.getElementById("notes-view");
  const authForm = document.getElementById("auth-form");
  const authMessage = document.getElementById("auth-message");
  const setupMessage = document.getElementById("setup-message");
  const authEmail = document.getElementById("auth-email");
  const authPassword = document.getElementById("auth-password");
  const passwordConfirm = document.getElementById("auth-password-confirm");
  const confirmPasswordField = document.getElementById("confirm-password-field");
  const authSubmit = document.getElementById("auth-submit");
  const authTitle = document.getElementById("auth-title");
  const registerModeButton = document.getElementById("register-mode");
  const loginModeButton = document.getElementById("login-mode");
  const userEmail = document.getElementById("user-email");
  const signOutButton = document.getElementById("sign-out");
  const noteForm = document.getElementById("note-form");
  const noteTitle = document.getElementById("note-title");
  const noteBody = document.getElementById("note-body");
  const noteFormTitle = document.getElementById("note-form-title");
  const noteFormMessage = document.getElementById("note-form-message");
  const saveNoteButton = document.getElementById("save-note");
  const cancelEditButton = document.getElementById("cancel-edit");
  const notesMessage = document.getElementById("notes-message");
  const notesList = document.getElementById("notes-list");

  let supabaseClient = null;
  let authMode = "register";
  let currentUser = null;
  let activeUserId = null;
  let editingNoteId = null;
  let noteLoadVersion = 0;

  function setMessage(element, message, state = "") {
    element.textContent = message;
    if (state) {
      element.dataset.state = state;
    } else {
      delete element.dataset.state;
    }
  }

  function errorMessage(error, fallback) {
    if (error && typeof error.message === "string" && error.message) {
      return error.message;
    }
    return fallback;
  }

  function disableAuthentication(message) {
    setupMessage.textContent = message;
    setupMessage.hidden = false;
    authForm.querySelectorAll("input, button[type='submit']").forEach((control) => {
      control.disabled = true;
    });
  }

  function setAuthMode(mode) {
    authMode = mode;
    const registering = mode === "register";
    authTitle.textContent = registering ? "Your thoughts, in one place." : "Welcome back.";
    authSubmit.textContent = registering ? "Create account" : "Log in";
    registerModeButton.classList.toggle("is-active", registering);
    loginModeButton.classList.toggle("is-active", !registering);
    registerModeButton.setAttribute("aria-pressed", String(registering));
    loginModeButton.setAttribute("aria-pressed", String(!registering));
    confirmPasswordField.hidden = !registering;
    passwordConfirm.required = registering;
    authPassword.autocomplete = registering ? "new-password" : "current-password";
    setMessage(authMessage, "");
  }

  function resetNoteForm() {
    noteForm.reset();
    editingNoteId = null;
    noteFormTitle.textContent = "New note";
    saveNoteButton.textContent = "Save note";
    cancelEditButton.hidden = true;
    setMessage(noteFormMessage, "");
  }

  function formatUpdatedAt(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }
    return `Updated ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(date)}`;
  }

  function renderNotes(notes) {
    notesList.replaceChildren();

    if (notes.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "No notes yet. Create your first note to get started.";
      notesList.append(empty);
      return;
    }

    for (const note of notes) {
      const item = document.createElement("li");
      const card = document.createElement("article");
      card.className = "note-card";

      const title = document.createElement("h3");
      title.textContent = note.title;

      const date = document.createElement("p");
      date.className = "note-date";
      date.textContent = formatUpdatedAt(note.updated_at);

      const body = document.createElement("p");
      body.className = "note-content";
      body.textContent = note.body || "No note text.";

      const actions = document.createElement("div");
      actions.className = "note-actions";

      const editButton = document.createElement("button");
      editButton.className = "button button-secondary";
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.setAttribute("aria-label", `Edit note: ${note.title}`);
      editButton.addEventListener("click", () => {
        editingNoteId = note.id;
        noteTitle.value = note.title;
        noteBody.value = note.body;
        noteFormTitle.textContent = "Edit note";
        saveNoteButton.textContent = "Save changes";
        cancelEditButton.hidden = false;
        setMessage(noteFormMessage, "");
        noteTitle.focus();
      });

      const deleteButton = document.createElement("button");
      deleteButton.className = "button button-danger";
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.setAttribute("aria-label", `Delete note: ${note.title}`);
      deleteButton.addEventListener("click", () => {
        void deleteNote(note);
      });

      actions.append(editButton, deleteButton);
      card.append(title, date, body, actions);
      item.append(card);
      notesList.append(item);
    }
  }

  async function loadNotes() {
    if (!supabaseClient || !currentUser) {
      return;
    }

    const requestVersion = ++noteLoadVersion;
    const requestedUserId = currentUser.id;
    setMessage(notesMessage, "Loading your notes…");

    try {
      const { data, error } = await supabaseClient
        .from("notes")
        .select("id, title, body, created_at, updated_at")
        .order("updated_at", { ascending: false });

      if (requestVersion !== noteLoadVersion || currentUser?.id !== requestedUserId) {
        return;
      }
      if (error) {
        setMessage(notesMessage, error.message, "error");
        return;
      }

      renderNotes(data);
      setMessage(notesMessage, "");
    } catch (error) {
      if (requestVersion === noteLoadVersion && currentUser?.id === requestedUserId) {
        setMessage(notesMessage, errorMessage(error, "Could not load notes. Please try again."), "error");
      }
    }
  }

  async function applySession(session) {
    const nextUser = session?.user ?? null;
    const nextUserId = nextUser?.id ?? null;
    const userChanged = nextUserId !== activeUserId;
    currentUser = nextUser;
    authView.hidden = Boolean(nextUser);
    notesView.hidden = !nextUser;

    if (!nextUser) {
      activeUserId = null;
      noteLoadVersion += 1;
      resetNoteForm();
      notesList.replaceChildren();
      setMessage(notesMessage, "");
      return;
    }

    activeUserId = nextUserId;
    userEmail.textContent = nextUser.email;
    if (userChanged) {
      resetNoteForm();
      await loadNotes();
    }
  }

  async function deleteNote(note) {
    if (!supabaseClient || !currentUser) {
      return;
    }
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) {
      return;
    }

    setMessage(notesMessage, "Deleting note…");
    try {
      const { error } = await supabaseClient
        .from("notes")
        .delete()
        .eq("id", note.id)
        .select("id")
        .single();

      if (error) {
        setMessage(notesMessage, error.message, "error");
        return;
      }
      if (editingNoteId === note.id) {
        resetNoteForm();
      }
      await loadNotes();
      setMessage(notesMessage, "Note deleted.", "success");
    } catch (error) {
      setMessage(notesMessage, errorMessage(error, "Could not delete the note. Please try again."), "error");
    }
  }

  registerModeButton.addEventListener("click", () => setAuthMode("register"));
  loginModeButton.addEventListener("click", () => setAuthMode("login"));

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!supabaseClient) {
      return;
    }

    const email = authEmail.value.trim();
    const password = authPassword.value;
    if (authMode === "register" && password !== passwordConfirm.value) {
      setMessage(authMessage, "The passwords do not match.", "error");
      passwordConfirm.focus();
      return;
    }

    authSubmit.disabled = true;
    setMessage(authMessage, authMode === "register" ? "Creating your account…" : "Signing in…");

    try {
      if (authMode === "register") {
        const { data, error } = await supabaseClient.auth.signUp({ email, password });
        if (error) {
          setMessage(authMessage, error.message, "error");
          return;
        }
        if (data.session) {
          setMessage(authMessage, "Account created. You are signed in.", "success");
        } else {
          setMessage(authMessage, "Account created. Check your email to confirm it, then log in.", "success");
        }
      } else {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
          setMessage(authMessage, error.message, "error");
          return;
        }
        setMessage(authMessage, "Signed in.", "success");
      }
    } catch (error) {
      setMessage(authMessage, errorMessage(error, "Authentication failed. Please try again."), "error");
    } finally {
      authSubmit.disabled = false;
    }
  });

  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!supabaseClient || !currentUser) {
      setMessage(noteFormMessage, "Sign in before saving a note.", "error");
      return;
    }

    const title = noteTitle.value.trim();
    if (!title) {
      setMessage(noteFormMessage, "Enter a title for the note.", "error");
      noteTitle.focus();
      return;
    }

    const noteValues = { title, body: noteBody.value };
    const noteId = editingNoteId;
    const isEditing = Boolean(noteId);
    saveNoteButton.disabled = true;
    setMessage(noteFormMessage, isEditing ? "Saving changes…" : "Saving note…");

    try {
      let result;
      if (isEditing) {
        result = await supabaseClient
          .from("notes")
          .update(noteValues)
          .eq("id", noteId)
          .select("id")
          .single();
      } else {
        result = await supabaseClient
          .from("notes")
          .insert(noteValues)
          .select("id")
          .single();
      }

      if (result.error) {
        setMessage(noteFormMessage, result.error.message, "error");
        return;
      }

      resetNoteForm();
      await loadNotes();
      setMessage(noteFormMessage, isEditing ? "Note updated." : "Note saved.", "success");
    } catch (error) {
      setMessage(noteFormMessage, errorMessage(error, "Could not save the note. Please try again."), "error");
    } finally {
      saveNoteButton.disabled = false;
    }
  });

  cancelEditButton.addEventListener("click", resetNoteForm);

  signOutButton.addEventListener("click", async () => {
    if (!supabaseClient) {
      return;
    }
    signOutButton.disabled = true;
    try {
      const { error } = await supabaseClient.auth.signOut();
      if (error) {
        setMessage(notesMessage, error.message, "error");
        return;
      }
      setMessage(authMessage, "You have been logged out.", "success");
    } catch (error) {
      setMessage(notesMessage, errorMessage(error, "Could not log out. Please try again."), "error");
    } finally {
      signOutButton.disabled = false;
    }
  });

  setAuthMode("register");

  const config = window.SUPABASE_CONFIG;
  const hasConfig = config
    && typeof config.url === "string"
    && typeof config.anonKey === "string"
    && !/YOUR-PROJECT|YOUR_SUPABASE/i.test(`${config.url} ${config.anonKey}`);

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    disableAuthentication("The Supabase client could not load. Check your internet connection and reload the page.");
  } else if (!hasConfig) {
    disableAuthentication("Add your Supabase project URL and publishable/anon key to supabase-config.js to enable sign-in.");
  } else {
    try {
      supabaseClient = window.supabase.createClient(config.url, config.anonKey);
      supabaseClient.auth.onAuthStateChange((_event, session) => {
        window.setTimeout(() => {
          void applySession(session);
        }, 0);
      });

      supabaseClient.auth.getSession()
        .then(({ data, error }) => {
          if (error) {
            setMessage(authMessage, error.message, "error");
            return;
          }
          void applySession(data.session);
        })
        .catch((error) => {
          setMessage(authMessage, errorMessage(error, "Could not restore your session."), "error");
        });
    } catch (error) {
      supabaseClient = null;
      disableAuthentication(errorMessage(error, "Supabase configuration is invalid."));
    }
  }
})();
