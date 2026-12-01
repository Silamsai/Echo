import LegalLayout from '../components/LegalLayout';

const EchoPrivacy = () => (
  <LegalLayout title="Privacy Policy" updated="June 12, 2026">
    <section>
        <h2>1. Introduction</h2>
        <p>
            Welcome to ECHO ("we," "our," or "us"). We are committed to protecting your personal information and your right to privacy. If you have any questions or concerns about our policy, or our practices with regards to your personal information, please contact us.
        </p>
    </section>

    <section>
        <h2>2. Information We Collect</h2>
        <p>
            We collect personal information that you voluntarily provide to us when registering at ECHO, expressing an interest in obtaining information about us or our products and services, or otherwise contacting us.
        </p>
        <ul>
            <li>Account credentials (username, email address, password hash)</li>
            <li>OAuth profile information (when signing in via Google)</li>
            <li>Chat history, messages, attachments, and call logs necessary for real-time services</li>
        </ul>
    </section>

    <section>
        <h2>3. How We Use Your Information</h2>
        <p>
            We use personal information collected via our Services for a variety of business purposes described below. We process your personal information for these purposes in reliance on our legitimate business interests, in order to enter into or perform a contract with you, or with your consent.
        </p>
        <ul>
            <li>To facilitate account creation and logon process</li>
            <li>To deliver real-time messages, notifications, and calling services</li>
            <li>To maintain features like profile customization and cloud storage for attachments</li>
        </ul>
    </section>

    <section>
        <h2>4. Data Security</h2>
        <p>
            We use appropriate technical and organizational security measures designed to protect the security of any personal information we process. However, please also remember that we cannot guarantee that the internet itself is 100% secure. Although we will do our best to protect your personal information, transmission of personal information to and from our Services is at your own risk.
        </p>
    </section>

    <section>
        <h2>5. Your Privacy Rights</h2>
        <p>
            Depending on your location, you may have rights under applicable data protection laws (such as GDPR or CCPA). These may include the right to request access to and obtain a copy of your personal information, request rectification or erasure, or restrict the processing of your personal information.
        </p>
    </section>

    <section>
        <h2>6. Updates to This Policy</h2>
        <p>
            We may update this privacy policy from time to time. The updated version will be indicated by an updated "Last Updated" date and the updated version will be effective as soon as it is accessible. We encourage you to review this privacy policy frequently to be informed of how we are protecting your information.
        </p>
    </section>
  </LegalLayout>
);

export default EchoPrivacy;
