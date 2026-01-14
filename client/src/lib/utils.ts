import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, endOfMonth, addDays, isBefore, isAfter, startOfMonth } from "date-fns"
import { fr } from "date-fns/locale"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type DeadlineStatus = "en_attente" | "a_temps" | "hors_delai";

export interface DeadlineInfo {
  deadline: Date;
  status: DeadlineStatus;
  statusLabel: string;
  formattedDeadline: string;
}

/**
 * Calcule la date limite et le statut d'un audit basé sur les règles:
 * - Date limite = fin du mois assigné + 15 jours
 * - Exception décembre: doit être terminé avant le 31 décembre
 * - Exception janvier: pas de règle des 15 jours (deadline = fin janvier)
 * - L'auditeur peut soumettre à tout moment avant le mois prévu
 */
export function calculateAuditDeadline(
  dateAudit: Date | string,
  dateExecution: Date | string | null,
  rapportDeclare?: string | null
): DeadlineInfo {
  const auditDate = new Date(dateAudit);
  const month = auditDate.getMonth(); // 0-indexed (0 = janvier, 11 = décembre)
  
  let deadline: Date;
  
  if (month === 11) {
    // Décembre: doit être terminé avant le 31 décembre
    deadline = endOfMonth(auditDate);
  } else if (month === 0) {
    // Janvier: pas de règle des 15 jours (pour éviter de tomber en décembre)
    deadline = endOfMonth(auditDate);
  } else {
    // Autres mois: fin du mois + 15 jours
    deadline = addDays(endOfMonth(auditDate), 15);
  }
  
  const now = new Date();
  const executionDate = dateExecution ? new Date(dateExecution) : null;
  
  // Un audit est considéré "terminé" seulement si dateExecution ET rapportDeclare = "oui"
  const isCompleted = executionDate && rapportDeclare === "oui";
  
  let status: DeadlineStatus;
  let statusLabel: string;
  
  if (!executionDate) {
    // Pas encore exécuté
    if (isAfter(now, deadline)) {
      status = "hors_delai";
      statusLabel = "Hors délai";
    } else {
      status = "en_attente";
      statusLabel = "En attente";
    }
  } else if (!isCompleted) {
    // Exécuté mais rapport non déclaré - toujours en attente jusqu'à déclaration
    if (isAfter(now, deadline)) {
      status = "hors_delai";
      statusLabel = "Hors délai";
    } else {
      status = "en_attente";
      statusLabel = "En attente";
    }
  } else {
    // Terminé (exécuté ET rapport déclaré) - vérifier si c'était dans les délais
    if (isBefore(executionDate, deadline) || executionDate.getTime() === deadline.getTime()) {
      status = "a_temps";
      statusLabel = "À temps";
    } else {
      status = "hors_delai";
      statusLabel = "Hors délai";
    }
  }
  
  return {
    deadline,
    status,
    statusLabel,
    formattedDeadline: format(deadline, "dd/MM/yyyy", { locale: fr })
  };
}

/**
 * Formate une date d'audit en mois/année seulement
 */
export function formatDateInspection(date: Date | string): string {
  const d = new Date(date);
  return format(d, "MMMM yyyy", { locale: fr });
}

/**
 * Formate une date d'audit en mois/année court
 */
export function formatDateInspectionShort(date: Date | string): string {
  const d = new Date(date);
  return format(d, "MM/yyyy", { locale: fr });
}
