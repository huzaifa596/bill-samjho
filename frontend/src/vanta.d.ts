declare module "vanta/dist/vanta.net.min.js" {
  const effect: (options: Record<string, unknown>) => { destroy: () => void };
  export default effect;
}
