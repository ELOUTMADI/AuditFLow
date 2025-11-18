-- ============================================================
-- SCRIPT DE CRÉATION D'UN COMPTE SUPER ADMIN
-- ============================================================
-- Ce script est réservé au développeur UNIQUEMENT
-- Il permet de créer un compte super_admin pour une entreprise
-- 
-- IMPORTANT: 
-- - Un seul super_admin par organisation
-- - Le super_admin est limité à son organisation uniquement
-- - Seul le développeur peut exécuter ce script
-- ============================================================

-- ÉTAPE 1: Créer une organisation (si elle n'existe pas déjà)
-- Remplacez 'Nom de l'Entreprise' par le nom réel de l'entreprise
INSERT INTO organisations (nom)
VALUES ('Nom de l''Entreprise')
ON CONFLICT DO NOTHING
RETURNING id;
-- Note: Copiez l'ID retourné pour l'utiliser à l'étape 2

-- ÉTAPE 2: Créer le compte super_admin
-- Remplacez les valeurs suivantes:
-- - {ORGANISATION_ID}: L'ID de l'organisation (obtenu à l'étape 1)
-- - {EMAIL}: L'email du super admin
-- - {PASSWORD_HASH}: Le hash bcrypt du mot de passe (généré avec le script ci-dessous)
INSERT INTO users (
  id_organisation,
  email,
  password_hash,
  first_name,
  last_name,
  role,
  statut,
  email_verified
)
VALUES (
  '{ORGANISATION_ID}',
  '{EMAIL}',
  '{PASSWORD_HASH}',
  'Super',
  'Admin',
  'super_admin',
  'actif',
  NOW()
)
RETURNING id, email, role;

-- ============================================================
-- GÉNÉRATION DU HASH DE MOT DE PASSE
-- ============================================================
-- Exécutez cette commande Node.js pour générer le hash:
-- 
-- node -e "const bcrypt = require('bcrypt'); bcrypt.hash('VOTRE_MOT_DE_PASSE', 12).then(hash => console.log(hash));"
-- 
-- Exemple:
-- node -e "const bcrypt = require('bcrypt'); bcrypt.hash('Aa.123456!', 12).then(hash => console.log(hash));"
-- 
-- Résultat:
-- $2b$12$tQCntiTlU2RDQ0r/gz9q0e6To8RuY6jDQcz9DRmKof63oTxQb36LO
-- ============================================================

-- ============================================================
-- EXEMPLE COMPLET
-- ============================================================
-- 1. Créer l'organisation:
-- INSERT INTO organisations (nom) VALUES ('Entreprise ABC') RETURNING id;
-- Résultat: id = 'abc123-456-789'
--
-- 2. Générer le hash:
-- node -e "const bcrypt = require('bcrypt'); bcrypt.hash('SecurePass123!', 12).then(hash => console.log(hash));"
-- Résultat: $2b$12$xyz...
--
-- 3. Créer le super_admin:
-- INSERT INTO users (id_organisation, email, password_hash, first_name, last_name, role, statut, email_verified)
-- VALUES ('abc123-456-789', 'admin@entrepriseabc.com', '$2b$12$xyz...', 'Super', 'Admin', 'super_admin', 'actif', NOW())
-- RETURNING id, email, role;
-- ============================================================

-- ============================================================
-- VÉRIFICATION
-- ============================================================
-- Pour vérifier que le super_admin a été créé correctement:
SELECT 
  u.id,
  u.email,
  u.role,
  u.statut,
  o.nom as organisation
FROM users u
JOIN organisations o ON u.id_organisation = o.id
WHERE u.role = 'super_admin'
ORDER BY u.created_at DESC;
-- ============================================================
