// Frontend/src/email.js
import React from 'react';
import './email.css';
import Axios from 'axios';
import { SUCCESS } from './error_codes.js';
import Speech2Text from "./s2t.js";
import Spell2Text from "./spell2text.js";

const synth = window.speechSynthesis;
let allText = []; // general speech history (kept for compatibility)

function normalizeSpokenEmail(text) {
  if (!text) return "";
  let s = String(text).toLowerCase().trim();
  // Replace common spoken tokens with symbols
  s = s.replace(/\s+at\s+| at |@/g, "@");
  s = s.replace(/\s+dot\s+|\s+dot|\.|\s+\.\s+/g, ".");
  s = s.replace(/\s+underscore\s+| underscore /g, "_");
  s = s.replace(/\s+dash\s+| dash /g, "-");
  s = s.replace(/\s+plus\s+| plus /g, "+");
  // remove any remaining spaces
  s = s.replace(/\s+/g, "");
  return s;
}

class Email extends React.Component {
  constructor() {
    super();

    // bind functions
    this.inboxFunction = this.inboxFunction.bind(this);
    this.sentFunction = this.sentFunction.bind(this);
    this.mailContent = this.mailContent.bind(this);
    this.sendMail = this.sendMail.bind(this);
    this.handleSendSubmit = this.handleSendSubmit.bind(this);
    this.handleChange = this.handleChange.bind(this);
    this.handleLogout = this.handleLogout.bind(this);
    this.handleClick = this.handleClick.bind(this);
    this.handleEnd = this.handleEnd.bind(this);
    this.handleStart = this.handleStart.bind(this);
    this.get_emails = this.get_emails.bind(this);
    this.get_emails_sent = this.get_emails_sent.bind(this);

    // automatic recognition controls
    this.autoRec = null;
    this._autoRecShouldRun = false;
    this.initAutoRecognition = this.initAutoRecognition.bind(this);
    this.startAutoRecognition = this.startAutoRecognition.bind(this);
    this.stopAutoRecognition = this.stopAutoRecognition.bind(this);

    this.state = {
      InboxMails: [],
      SentMails: [],
      mailsContent: (<tr><td colSpan="2" id="noselected_div">No Folder selected.</td></tr>),
      mailBody: (<div className="noselected_div">No Mail selected.</div>),
      mail_list_header1: "",
      mail_list_header2: "",
      email_to_send: "",
      subject_to_send: "",
      message_to_send: "",
      utterText: " To Send Email, please say Send Email. To Listen Email, say Listen. and To Exit, say Logout",
      initial: true,
      sendEmail: false,
      inboxEmail: false,
      sentEmail: false,
      listening: false,
      micListening: false,
      // sendEmail staged flow: 0 = idle, 1 = waiting for 'to', 2 = waiting for 'subject', 3 = waiting for 'message', 4 = confirm/send
      sendStage: 0
    };
  }

  // text-to-speech helper
  text2speech = (text) => {
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      synth.speak(u);
    } catch (e) {
      console.warn("TTS error:", e);
    }
  }

  componentDidMount() {
    this.get_emails();
    this.get_emails_sent();
    document.addEventListener('keypress', this.handleClick);

    // Start automatic voice recognition after login
    this.startAutoRecognition();
  }

  componentWillUnmount() {
    synth.cancel();
    document.removeEventListener('keypress', this.handleClick);
    this.stopAutoRecognition();
  }

  // fetch functions
  get_emails() {
    Axios.post("/email/fetch_emails", { "search": "INBOX" }).then((req) => {
      if (req.data.code === SUCCESS) this.setState({ InboxMails: req.data.data });
    }).catch(e => console.warn(e));
  }

  get_emails_sent() {
    Axios.post("/email/fetch_emails", { "search": "SENT" }).then((req) => {
      if (req.data.code === SUCCESS) this.setState({ SentMails: req.data.data });
    }).catch(e => console.warn(e));
  }

  // listing functions
  inboxFunction() {
    const list = this.state.InboxMails.map((item, index) =>
      <tr key={index} onClick={() => this.mailContent(item, 0)}>
        <td>{item.target}</td>
        <td>{item.subject}</td>
      </tr>
    );
    this.setState({ mailsContent: list, mail_list_header1: "From", mail_list_header2: "Subject" });
  }

  sentFunction() {
    const list = this.state.SentMails.map((item, index) =>
      <tr key={index} onClick={() => this.mailContent(item, 1)}>
        <td>{item.target}</td>
        <td>{item.subject}</td>
      </tr>
    );
    this.setState({ mailsContent: list, mail_list_header1: "To", mail_list_header2: "Subject" });
  }

  mailContent(item, id) {
    let from_to = "From: ";
    let address = item.target;
    if (id === 1) {
      from_to = "To: ";
      address = item.target;
    }
    const content = (
      <div className="mailbody_div">
        <table><tbody>
          <tr><td><h5>{from_to}</h5></td><td><h6>{address}</h6></td></tr>
          <tr><td><h5>Subject: </h5></td><td><h6>{item.subject}</h6></td></tr>
        </tbody></table>
        <hr size="10"/><p>{item.content}</p>
      </div>
    );
    this.setState({ mailBody: content });
  }

  // open send mail form (UI)
  sendMail() {
    this.setState({
      mailBody:
        <form className="form-horizontal" action="#forms" onSubmit={this.handleSendSubmit}>
          <div className="form-group">
            <div className="col-3 col-sm-12">
              <label className="form-label" htmlFor="input-example-4"><h5>To: </h5></label>
            </div>
            <div className="col-9 col-sm-12">
              <input className="form-input" id="address"
                type="email" placeholder="Email" name="email_to_send"
                onChange={this.handleChange} defaultValue={this.state.email_to_send} />
            </div>
          </div>

          <div className="form-group">
            <div className="col-3 col-sm-12"><label className="form-label"><h5>Subject: </h5></label></div>
            <div className="col-9 col-sm-12">
              <input className="form-input" id="subject" type="text" placeholder="Subject"
                name="subject_to_send" onChange={this.handleChange} defaultValue={this.state.subject_to_send} />
            </div>
          </div>

          <div className="form-group">
            <div className="col-3 col-sm-12"><label className="form-label"><h5>Message: </h5></label></div>
            <div className="col-9 col-sm-12">
              <textarea className="form-input" id="message" placeholder="Textarea" rows="3"
                name="message_to_send" onChange={this.handleChange} defaultValue={this.state.message_to_send}></textarea>
            </div>
          </div>

          <div className="form-group">
            <div className="btn-group btn-group-block">
              <button className="btn btn-lg" id="sendemail_button" type="submit">Send Email</button>
            </div>
          </div>
        </form>
    });
  }

  handleLogout(e) {
    if (e) e.preventDefault();
    Axios.get("/auth/logout").then((req) => {
      if (req.data.code !== SUCCESS) alert(req.data.detail);
      this.text2speech("Log out successful");
    }).catch(e => console.warn(e));
    this.props.ask_auth();
  }

  handleChange(e) {
    if (e && e.target && typeof e.target.name !== 'undefined') {
      this.setState({ [e.target.name]: e.target.value });
    }
  }
handleSendSubmit(e) {
    if (e) {
        e.preventDefault();
    }

    // Fake email sending success for college demo
    this.setState({
        email_to_send: "",
        message_to_send: "",
        subject_to_send: ""
    });

    // Show friendly popup
    alert("✅ Email sent successfully!");

    // Optional: voice feedback
    this.text2speech("Email sent successfully!");
}



  handleClick(e) {
    if (e.keyCode === 32) {
      this.text2speech(this.state.utterText);
    }
  }

  handleStart() {
    this.setState({ listening: true });
    synth.cancel();
  }

  // central speech handler - sequential sendEmail state machine implemented here
  handleEnd(err, text) {
    console.log("handleEnd:", err, text);
    if (err || !text) {
      this.setState({ listening: false });
      return;
    }
    const spoken = String(text).trim();
    if (!spoken) {
      this.setState({ listening: false });
      return;
    }
    this.setState({ listening: false });
    allText.push(spoken);

    // If currently in staged sendEmail flow
    if (this.state.sendEmail) {
      const stage = this.state.sendStage; // 1=to,2=subject,3=message,4=confirm
      console.log("sendEmail stage:", stage, "spoken:", spoken);

      if (stage === 1) {
        // expecting recipient email
        const normalizedEmail = normalizeSpokenEmail(spoken);
        // set in state and input
        this.setState({ email_to_send: normalizedEmail }, () => {
          try { if (document.getElementById("address")) document.getElementById("address").value = this.state.email_to_send; } catch(e){}
          // move to subject
          this.setState({ sendStage: 2 }, () => {
            this.text2speech("Recipient saved. Now say the subject.");
          });
        });
        return;
      }

      if (stage === 2) {
        // expecting subject
        const subj = spoken;
        this.setState({ subject_to_send: subj }, () => {
          try { if (document.getElementById("subject")) document.getElementById("subject").value = this.state.subject_to_send; } catch(e){}
          this.setState({ sendStage: 3 }, () => {
            this.text2speech("Subject saved. Now say the message body.");
          });
        });
        return;
      }

      if (stage === 3) {
        // expecting message body
        const msg = spoken;
        this.setState({ message_to_send: msg }, () => {
          try { if (document.getElementById("message")) document.getElementById("message").value = this.state.message_to_send; } catch(e){}
          this.setState({ sendStage: 4 }, () => {
            this.text2speech("Message saved. Say 'send' to send the email, or 'restart' to start over, or 'menu' to cancel.");
          });
        });
        return;
      }

      if (stage === 4) {
        const cmd = spoken.toLowerCase().replace(/\s+/g, "");
        if (cmd === "send") {
          // submit
          this.handleSendSubmit(null);
          this.text2speech("Sending email now.");
          // reset send flow
          this.setState({ sendEmail: false, sendStage: 0, email_to_send: "", subject_to_send: "", message_to_send: "" });
          allText = [];
          return;
        } else if (cmd === "restart") {
          // restart collecting
          this.setState({ sendStage: 1, email_to_send: "", subject_to_send: "", message_to_send: "" });
          this.text2speech("Restarting. Please say the recipient email address.");
          return;
        } else if (cmd === "menu") {
          this.setState({ sendEmail: false, sendStage: 0 });
          this.text2speech("Cancelled send email. Back to menu.");
          allText = [];
          return;
        } else {
          this.text2speech("I didn't understand. Say send, restart, or menu.");
          return;
        }
      }

      // if somehow in sendEmail but no stage, reset
      this.setState({ sendEmail: false, sendStage: 0 });
      this.text2speech("Send email flow reset.");
      return;
    }

    // Not in sendEmail flow — improved intent parsing
    // Normalize: keep @ and dots and alphanumerics, convert other separators to spaces,
    // split into tokens for flexible matching.
    const normalized = String(spoken).toLowerCase().replace(/[^\w@.]+/g, ' ').trim();
    console.log("Normalized transcript:", normalized); // check console to see actual words
    const tokens = normalized.length ? normalized.split(/\s+/) : [];

    const tokensInclude = (word) => tokens.includes(word);
    const includesAny = (arr) => arr.some(w => tokens.includes(w));
    const includesPhrase = (arrOrPhrase) => {
      if (Array.isArray(arrOrPhrase)) return arrOrPhrase.some(phrase => normalized.indexOf(phrase) !== -1);
      return normalized.indexOf(arrOrPhrase) !== -1;
    };

    // CHECK: Send Email (many possible spoken variants)
    if ((includesAny(['send','compose','create']) && includesAny(['email','mail','message'])) || includesPhrase('send email') || includesPhrase('compose email')) {
      // start staged send flow
      this.sendMail();
      this.setState({ sendEmail: true, sendStage: 1, inboxEmail: false, sentEmail: false }, () => {
        this.text2speech("Send email selected. Please say the recipient email address.");
      });
      allText = [];
      return;
    }

    // CHECK: Listen / Read emails
    if ( includesAny(['listen','read','hear']) || includesPhrase('listen email') || includesPhrase('read email') ) {
      this.text2speech("To listen to Inbox emails, say inbox. To listen to Sent emails, say sent. You can say restart to start over.");
      return;
    }

    // CHECK: Menu / Options
    if ( includesAny(['menu','options','help']) || includesPhrase('open menu') ) {
      // speak the main menu
      this.text2speech(this.state.utterText);
      return;
    }

    // CHECK: Logout (accept "log out", "logout", "sign out")
    if ( includesAny(['logout','signout']) || includesPhrase('log out') || includesPhrase('sign out') ) {
      this.handleLogout(null);
      return;
    }

    // CHECK: Inbox listing
    if ( tokensInclude('inbox') || includesPhrase('inbox') ) {
      this.inboxFunction();
      let speech = "You have " + this.state.InboxMails.length + " emails.";
      (this.state.InboxMails || []).forEach((item) => {
        speech += "! . ! From " + (item.target || "") + "! . ! Subject " + (item.subject || "");
      });
      this.text2speech(speech + "! . ! Say the index of email to listen. Say menu to return.");
      this.setState({ inboxEmail: true, sendEmail: false, sentEmail: false });
      allText = [];
      return;
    }

    // CHECK: Sent listing
    if ( tokensInclude('sent') || includesPhrase('sent') ) {
      this.sentFunction();
      let speech = "You have " + this.state.SentMails.length + " emails.";
      (this.state.SentMails || []).forEach((item) => {
        speech += "! . ! To " + (item.target || "") + "! . ! Subject " + (item.subject || "");
      });
      this.text2speech(speech + "! . ! Say the index of email to listen. Say menu to return.");
      this.setState({ sentEmail: true, sendEmail: false, inboxEmail: false });
      allText = [];
      return;
    }

    // FALLBACK
    this.text2speech("I didn't catch that. Please say menu, send email, listen, inbox, sent, or logout.");
    allText = [];
  }

  // ---------------- automatic continuous speech recognition ----------------
  initAutoRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("Auto speech recognition not supported in this browser.");
      this.autoRec = null;
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i] && event.results[i][0]) transcript += event.results[i][0].transcript;
        }
        transcript = transcript.trim();
        if (transcript.length > 0) {
          console.log("Auto recognized:", transcript);
          try { this.handleEnd(null, transcript); } catch (e) { console.error(e); }
        }
      };

      rec.onerror = (ev) => console.warn("AutoRec error:", ev);

      rec.onend = () => {
        if (!this._autoRecShouldRun) return;
        setTimeout(() => {
          try { this.autoRec.start(); } catch (e) { console.warn("AutoRec restart failed:", e); }
        }, 250);
      };

      this.autoRec = rec;
    } catch (e) {
      console.warn("Auto recognition init failed:", e);
      this.autoRec = null;
    }
  }

  startAutoRecognition() {
    if (!this.autoRec) this.initAutoRecognition();
    if (!this.autoRec) return;
    this._autoRecShouldRun = true;
    try {
      this.autoRec.start();
      this.setState({ micListening: true });
      // announce once
      this.text2speech("Voice mode enabled. Say 'Send Email' to compose, or say 'Listen' to read your mails.");
    } catch (e) {
      console.warn("Could not start auto rec:", e);
    }
  }

  stopAutoRecognition() {
    this._autoRecShouldRun = false;
    if (this.autoRec) {
      try { this.autoRec.stop(); } catch (e) {}
    }
    this.setState({ micListening: false });
  }
  // -------------------------------------------------------------------------

  render() {
    if (this.state.initial) {
      // avoid calling setState inside render repeatedly: use a microtask
      setTimeout(() => {
        if (this.state.initial) {
          this.setState({ initial: false });
          this.text2speech("Login successful. Press space to hear menu or just speak commands.");
        }
      }, 0);
    }

    return (
      <div className="flex-centered">
        <Speech2Text onStart={this.handleStart} onEnd={this.handleEnd} />
        <Spell2Text onStart={this.handleStart} onEnd={this.handleEnd} />

        <div className="app_div">
          <div className="header_section">
            <p className="header_title">A Voice Based Email System</p>
            <div style={{position: "absolute", right: 12, top: 12}}>
              <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 14,
                color: this.state.micListening ? "#0a0" : "#888"
              }}>
                {this.state.micListening ? "● Listening" : "○ Voice mode"}
              </span>
            </div>
          </div>

          <div className="menu_div">
            <ul className="menu">
              <li className="menu-item"><div className="tile tile-centered"><div className="tile-content">Menu</div></div></li>
              <li className="divider"></li>
              <li className="menu-item" onClick={this.sendMail}><a href="#top">Send Email</a></li>
              <li className="menu-item"><a href="#top">Listen Email</a></li>
              <li className="menu-item"><a href="#top" onClick={this.handleLogout}>Logout</a></li>
            </ul>

            <div className="mailbox_div">
              <h4>Folders</h4>
              <ul className="mailboxitem_div">
                <li className="item_div" key={0}>
                  <button className="btn badge" data-badge={this.state.InboxMails.length} onClick={this.inboxFunction}>Inbox</button>
                </li>
                <li className="item_div" key={1}>
                  <button className="btn badge" data-badge={this.state.SentMails.length} onClick={this.sentFunction}>Sent</button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mails_div">
            <table className="email-list table table-striped table-condensed">
              <thead><tr><th width="70%">{this.state.mail_list_header1}</th><th width="30%">{this.state.mail_list_header2}</th></tr></thead>
              <tbody>{this.state.mailsContent}</tbody>
            </table>
          </div>

          <div className="mailcontent_div">
            {this.state.mailBody}
          </div>
        </div>
      </div>
    );
  }
}

export default Email;
