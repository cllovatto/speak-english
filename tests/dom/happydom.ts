/**
 * HappyDOM registration for the DOM tier.
 *
 * Preloaded only for tests/dom: the other tiers must not have a DOM, or a component
 * test passing under a fake DOM could hide something that only breaks in a real
 * browser. That is what tests/e2e is for.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register();
