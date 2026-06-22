import Icon from "@/components/ui/Icon";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-brand">
        <Icon name="graduation" size={15} />
        <span>© Portail Étudiant Intelligent</span>
      </div>
      <div>v1.0</div>
    </footer>
  );
}
