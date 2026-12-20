/*
  Site settings. Everything a rename or a launch changes lives here.
  waitlistEndpoint: the URL that saves a signup. Leave it empty until it exists; the form then says
  plainly that nothing was saved. The site sends: POST JSON { email, role, ref, source }.
  Expected answers: 200 or 201 { position, referralCode }, 409 { position, referralCode } if already joined.
*/
window.OPS_CONFIG = {
  name: "OpsMath",
  domain: "opsmath.com",            // placeholder until the domain is cleared
  contactEmail: "hello@opsmath.com", // placeholder
  waitlistEndpoint: "",
  showWaitlistCountFrom: 500,        // show the live count only once it passes this
  disclaimer: "SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this website."
};
