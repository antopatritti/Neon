  (function () {
        "use strict";
        var cfg = window.NEON_SUPABASE_CONFIG || {};
        var sb = null,
          mode = "signin";
        var hash = location.hash || "";
        var recoveryPending = /type=recovery/.test(hash);
        var hashError = new URLSearchParams(hash.replace(/^#/, "")).get(
          "error_description",
        );
        var redirectUrl = location.origin + location.pathname;
        var $ = function (id) {
          return document.getElementById(id);
        };

        function show(view) {
          $("authView").classList.toggle("hidden", view !== "auth");
          $("pickView").classList.toggle("hidden", view !== "pick");
        }
        function say(msg) {
          $("status").textContent = msg || "";
        }

        var TEXT = {
          signin: [
            "Accedi",
            "Crea un account",
            "Accedi per scegliere la tua app.",
          ],
          signup: [
            "Crea account",
            "Ho già un account",
            "Crea il tuo account personale. Vale per tutte le app.",
          ],
          forgot: [
            "Invia link",
            "Torna all'accesso",
            "Scrivi la tua email: ti invieremo un link per scegliere una nuova password.",
          ],
          recovery: [
            "Salva password",
            "",
            "Scegli una nuova password per il tuo account.",
          ],
        };
        function setMode(m) {
          mode = m;
          var t = TEXT[m];
          $("submit").textContent = t[0];
          $("toggleBtn").textContent = t[1];
          $("authCopy").textContent = t[2];
          $("toggleBtn").classList.toggle("hidden", m === "recovery");
          $("forgotBtn").classList.toggle("hidden", m !== "signin");
          $("resendBtn").classList.add("hidden");
          $("emailWrap").classList.toggle("hidden", m === "recovery");
          $("passWrap").classList.toggle("hidden", m === "forgot");
          $("email").required = m !== "recovery";
          $("password").required = m !== "forgot";
          $('password').disabled = m === 'forgot';
          $("passLabel").textContent =
            m === "recovery" ? "NUOVA PASSWORD" : "PASSWORD";
          $("password").autocomplete =
            m === "signup" || m === "recovery"
              ? "new-password"
              : "current-password";
        }
        function authError(err) {
          var msg = (err && err.message) || "",
            code = (err && err.code) || "";
          if (code === "email_not_confirmed" || /not confirmed/i.test(msg)) {
            say(
              "Email non ancora confermata. Apri il link che ti abbiamo inviato oppure reinvialo.",
            );
            $("resendBtn").classList.remove("hidden");
          } else if (
            code === "invalid_credentials" ||
            /invalid login credentials/i.test(msg)
          )
            say(
              'Email o password non corretti. Se non ricordi la password, usa "Password dimenticata?".',
            );
          else if (
            /rate limit|too many|over_email_send_rate_limit/i.test(
              code + " " + msg,
            )
          )
            say("Troppe richieste email: attendi qualche minuto e riprova.");
          else say(msg || "Operazione non riuscita.");
        }

        /* ---- riepiloghi sulle tessere ---- */
        function eur(n) {
          return new Intl.NumberFormat("it-IT", {
            style: "currency",
            currency: "EUR",
          }).format(n);
        }
        function strong(parent, before, bold, after) {
          parent.textContent = before;
          var b = document.createElement("strong");
          b.textContent = bold;
          parent.append(b);
          if (after) parent.append(document.createTextNode(after));
        }
        async function loadStats() {
          var now = new Date(),
            y = now.getFullYear(),
            m = now.getMonth();
          var pad = function (n) {
            return String(n).padStart(2, "0");
          };
          var from = y + "-" + pad(m + 1) + "-01";
          var next = m === 11 ? y + 1 + "-01-01" : y + "-" + pad(m + 2) + "-01";
          var monthName = new Intl.DateTimeFormat("it-IT", {
            month: "long",
          }).format(now);
          try {
            var r = await sb
              .from("transactions")
              .select("amount")
              .gte("date", from)
              .lt("date", next)
              .limit(5000);
            if (r.error) throw r.error;
            var sum = (r.data || []).reduce(function (s, t) {
              return s + Number(t.amount || 0);
            }, 0);
            strong($("statSpese"), "Uscite di " + monthName + ": ", eur(sum));
          } catch (e) {
            $("statSpese").textContent = "Apri le tue spese";
          }
          try {
            var all = await sb
              .from("lezioni_lezioni")
              .select("id", { count: "exact", head: true });
            if (all.error) throw all.error;
            var done = await sb
              .from("lezioni_lezioni")
              .select("id", { count: "exact", head: true })
              .eq("status", 2);
            if (done.error) throw done.error;
            if (!all.count)
              $("statLezioni").textContent = "Crea la tua prima materia";
            else
              strong(
                $("statLezioni"),
                "",
                done.count + " su " + all.count,
                " lezioni complete",
              );
          } catch (e) {
            $("statLezioni").textContent =
              e && (e.code === "42P01" || e.code === "PGRST205")
                ? "Da configurare: vedi README"
                : "Apri il registro";
          }
          try {
            var dayQ = y + "-" + pad(m + 1) + "-" + pad(now.getDate());
            var cr = await sb
              .from("cibo_registro")
              .select("grams,kcal_100,kind,kcal_tot")
              .eq("day", dayQ)
              .limit(2000);
            if (cr.error)
              cr = await sb
                .from("cibo_registro")
                .select("grams,kcal_100")
                .eq("day", dayQ)
                .limit(2000); // database non ancora aggiornato
            if (cr.error) throw cr.error;
            var tgt = 0;
            try {
              var gr = await sb.from("cibo_obiettivi").select("kcal").limit(1);
              if (!gr.error && gr.data && gr.data[0])
                tgt = Number(gr.data[0].kcal) || 0;
            } catch (e3) {
              /* obiettivo facoltativo */
            }
            var nf = new Intl.NumberFormat("it-IT", {
              maximumFractionDigits: 0,
            });
            var eaten = Math.round(
              cr.data.reduce(function (s, r) {
                return (
                  s +
                  (r.kind === "estimated" || r.kind === "unlogged"
                    ? Number(r.kcal_tot) || 0
                    : (Number(r.grams) * Number(r.kcal_100)) / 100)
                );
              }, 0),
            );
            if (!cr.data.length && !tgt)
              $("statCibo").textContent = "Nessun pasto registrato oggi";
            else
              strong(
                $("statCibo"),
                "Oggi: ",
                nf.format(eaten) +
                  (tgt ? " / " + nf.format(tgt) : "") +
                  " kcal",
              );
          } catch (e) {
            $("statCibo").textContent =
              e && (e.code === "42P01" || e.code === "PGRST205")
                ? "Da configurare: vedi README"
                : "Apri il diario";
          }
        }

        function showPick(user) {
          $("acctEmail").textContent = user && user.email ? user.email : "";
          show("pick");
          loadStats();
        }

        /* ---- avvio ---- */
        async function start() {
          setMode("signin");
          if (
            !cfg.url ||
            !cfg.anonKey ||
            !window.supabase ||
            !window.supabase.createClient
          ) {
            show("auth");
            say(
              !cfg.url || !cfg.anonKey
                ? "Configurazione Supabase mancante in config.js."
                : "Impossibile caricare Supabase (sei offline?). Riprova tra poco.",
            );
            $("authForm").classList.add("hidden");
            $("toggleBtn").classList.add("hidden");
            $("forgotBtn").classList.add("hidden");
            return;
          }
          sb = window.supabase.createClient(cfg.url, cfg.anonKey);
          sb.auth.onAuthStateChange(function (ev) {
            if (ev === "PASSWORD_RECOVERY") {
              recoveryPending = true;
              setTimeout(function () {
                setMode("recovery");
                show("auth");
                say("");
              }, 0);
            }
            if (ev === "SIGNED_OUT")
              setTimeout(function () {
                setMode("signin");
                $("password").value = "";
                show("auth");
              }, 0);
          });
          if (hashError) {
            history.replaceState(null, "", location.pathname + location.search);
            setMode("forgot");
            show("auth");
            say(
              "Il link non è valido o è scaduto. Richiedine uno nuovo qui sotto.",
            );
            return;
          }
          var r = await sb.auth.getSession();
          if (r.error) {
            show("auth");
            say(r.error.message);
            return;
          }
          if (!r.data.session) {
            show("auth");
            return;
          }
          if (recoveryPending) {
            setMode("recovery");
            show("auth");
            say("");
            return;
          }
          showPick(r.data.session.user);
        }

        $("authForm").addEventListener("submit", async function (e) {
          e.preventDefault();
          if (!sb) return;
          $("submit").disabled = true;
          say("Connessione…");
          $("resendBtn").classList.add("hidden");
          var email = $("email").value.trim(),
            password = $("password").value;
          try {
            if (mode === "forgot") {
              var f = await sb.auth.resetPasswordForEmail(email, {
                redirectTo: redirectUrl,
              });
              if (f.error) throw f.error;
              say(
                "Se l'email è registrata, riceverai un link per scegliere una nuova password. Controlla anche lo spam.",
              );
              return;
            }
            if (mode === "recovery") {
              var u = await sb.auth.updateUser({ password: password });
              if (u.error) throw u.error;
              $("password").value = "";
              recoveryPending = false;
              setMode("signin");
              say("");
              showPick(u.data.user);
              return;
            }
            if (mode === "signup") {
              var s = await sb.auth.signUp({
                email: email,
                password: password,
                options: { emailRedirectTo: redirectUrl },
              });
              if (s.error) throw s.error;
              if (
                s.data.user &&
                s.data.user.identities &&
                s.data.user.identities.length === 0
              ) {
                setMode("signin");
                say(
                  'Questa email è già registrata: accedi oppure usa "Password dimenticata?".',
                );
                return;
              }
              if (!s.data.session) {
                say(
                  "Account creato. Ti abbiamo inviato un'email di conferma: apri il link, poi accedi.",
                );
                $("resendBtn").classList.remove("hidden");
                return;
              }
              $("password").value = "";
              showPick(s.data.user);
              return;
            }
            var si = await sb.auth.signInWithPassword({
              email: email,
              password: password,
            });
            if (si.error) throw si.error;
            $("password").value = "";
            say("");
            showPick(si.data.user);
          } catch (err) {
            authError(err);
          } finally {
            $("submit").disabled = false;
          }
        });
        $("toggleBtn").addEventListener("click", function () {
          setMode(mode === "signin" ? "signup" : "signin");
          say("");
        });
        $("forgotBtn").addEventListener("click", function () {
          setMode("forgot");
          say("");
        });
        $("resendBtn").addEventListener("click", async function () {
          var email = $("email").value.trim();
          if (!email || !sb) {
            say("Inserisci la tua email qui sopra.");
            return;
          }
          var btn = $("resendBtn");
          btn.classList.add("hidden");
          try {
            var r = await sb.auth.resend({
              type: "signup",
              email: email,
              options: { emailRedirectTo: redirectUrl },
            });
            if (r.error) throw r.error;
            say("Email di conferma reinviata. Controlla anche lo spam.");
          } catch (err) {
            authError(err);
            btn.classList.remove("hidden");
          }
        });
        $("signOut").addEventListener("click", async function () {
          if (sb) {
            try {
              await sb.auth.signOut();
            } catch (e) {}
          }
          setMode("signin");
          show("auth");
        });

        start();
        if (
          "serviceWorker" in navigator &&
          location.protocol.startsWith("http")
        )
          window.addEventListener("load", function () {
            navigator.serviceWorker
              .register("./sw.js", { updateViaCache: "none" })
              .then(function (r) {
                r.update();
              })
              .catch(function () {});
          });
      })();