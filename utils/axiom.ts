import { Logger } from 'tslog';

import { logFeatureDisabledOnce } from '@app/utils/features';
import { AxiomEvent } from '@app/domains/Analytics/Analytics.types/AxiomEvents';

const logger = new Logger({ name: 'AxiomClient' });
export const AXIOM_EDGE_DEPLOYMENT_BASE_URL = 'https://us-east-1.aws.edge.axiom.co'; // This is used for the ingest api endpoint
export const AXIOM_API_BASE_URL = 'https://api.axiom.co'; // This is used for queries
export const AXIOM_MENTIONS_DATASET_NAME =
  process.env.NODE_ENV === 'production' ? 'mentions-prod' : 'mentions-dev';
export const AXIOM_CREDITS_DATASET_NAME =
  process.env.NODE_ENV === 'production' ? 'credits-prod' : 'credits-dev';

type AxiomField = {
  name: string;
};

type AxiomTable = {
  fields: AxiomField[];
  columns: any[][];
};

const { AXIOM_API_TOKEN } = process.env;

export class AxiomClient {
  /**
   * Ingest a single event into Axiom
   */
  static async ingest(event: AxiomEvent, datasetName: string): Promise<void> {
    if (!AXIOM_API_TOKEN) {
      logFeatureDisabledOnce('eventAnalytics');
      return;
    }

    try {
      const eventWithTimestamp = {
        _time: new Date().toISOString(),
        ...event,
      };

      const response = await fetch(`${AXIOM_EDGE_DEPLOYMENT_BASE_URL}/v1/ingest/${datasetName}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${AXIOM_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([eventWithTimestamp]),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to ingest event to Axiom', {
          status: response.status,
          statusText: response.statusText,
          error: errorText,
        });
        // Don't throw - we don't want to fail the main flow
        return;
      }

      logger.debug('Event ingested to Axiom', {
        dataset: datasetName,
        eventType: event.event_type,
      });
    } catch (error) {
      logger.error('Error ingesting event to Axiom', {
        error,
        eventType: event.event_type,
      });
      // Don't throw - we don't want to fail the main flow
    }
  }

  /**
   * Ingest multiple events in a batch
   */
  static async ingestBatch(events: AxiomEvent[], datasetName: string): Promise<void> {
    if (!AXIOM_API_TOKEN) {
      logFeatureDisabledOnce('eventAnalytics');
      return;
    }

    if (events.length === 0) {
      return;
    }

    try {
      const eventsWithTimestamp = events.map((event) => ({
        _time: new Date().toISOString(),
        ...event,
      }));

      const response = await fetch(`${AXIOM_EDGE_DEPLOYMENT_BASE_URL}/v1/ingest/${datasetName}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${AXIOM_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventsWithTimestamp),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to ingest batch to Axiom', {
          status: response.status,
          statusText: response.statusText,
          error: errorText,
          count: events.length,
        });
        return;
      }

      logger.debug('Batch ingested to Axiom', {
        dataset: datasetName,
        count: events.length,
      });
    } catch (error) {
      logger.error('Error ingesting batch to Axiom', {
        error,
        count: events.length,
      });
    }
  }

  /**
   * Converts an Axiom table into an array of row objects
   */
  static axiomTableToRows(table: AxiomTable) {
    const fieldNames = table.fields.map((f) => f.name);
    const rowCount = table.columns[0]?.length ?? 0;

    const rows = [];

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const row: Record<string, any> = {};

      for (let fieldIndex = 0; fieldIndex < fieldNames.length; fieldIndex += 1) {
        row[fieldNames[fieldIndex]] = table.columns[fieldIndex]?.[rowIndex];
      }

      rows.push(row);
    }

    return rows;
  }

  /**
   * Query Axiom using APL
   */
  static async query<T = unknown>(apl: string): Promise<T[]> {
    if (!AXIOM_API_TOKEN) {
      logFeatureDisabledOnce('eventAnalytics');
      return [];
    }

    try {
      const response = await fetch(`${AXIOM_API_BASE_URL}/v1/datasets/_apl?format=tabular`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${AXIOM_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apl,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to query Axiom', {
          status: response.status,
          statusText: response.statusText,
          error: errorText,
        });
        throw new Error(`Axiom query error: ${response.statusText}`);
      }

      const result = await response.json();
      // one query per apl, so only the first and only table is returned
      return (this.axiomTableToRows(result.tables[0]) || []) as T[];
    } catch (error) {
      logger.error('Error querying Axiom', { error });
      throw error;
    }
  }
}
